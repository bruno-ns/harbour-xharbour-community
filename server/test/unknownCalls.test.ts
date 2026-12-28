import { ClassInfo, scanSource } from "../src/classes";
import { declaredNames } from "../src/declaredNames";
import { Provider } from "../src/provider";
import {
  findUnknownCalls,
  nameMatcher,
  parseUnknownCallsSetting,
  unknownCallDiagnostics,
} from "../src/unknownCalls";

/** Unknown calls of a source; `objects` gives the class of each receiver. */
function check(
  source: string,
  functions: string[] = [],
  objects: Record<string, string> = {},
) {
  const provider = new Provider();
  provider.parseString(source, "file:///a.prg");
  const lines = source.split("\n");
  const classes = new Map<string, ClassInfo>(
    scanSource(source).classes.map((c) => [c.nameCmp, c]),
  );
  const known = new Set([...functions, ...declaredNames(source)]);
  for (const info of provider.funcList) known.add(info.nameCmp);
  return findUnknownCalls(provider, (l) => lines[l], {
    functionExists: (name) => known.has(name),
    classes: (name) => classes.get(name),
    classOfObject: (line, colon) => {
      const receiver = /(\w*):?$/.exec(lines[line].slice(0, colon))![1];
      return classes.get(objects[receiver]);
    },
  });
}

const names = (source: string, functions?: string[]) =>
  check(source, functions).map((c) => c.name);

describe("unknown functions", () => {
  it("reports a call of a function that does not exist, with its position", () => {
    expect(check("FUNCTION Main()\n   Missing( 1 )\nRETURN NIL")).toEqual([
      { name: "Missing", kind: "function", line: 1, col: 3 },
    ]);
  });

  it("accepts the routines of the file and the known names, ignoring case", () => {
    const source = [
      "FUNCTION Main()",
      "   helper()",
      "   OTHER()",
      "   AllTrim( '' )",
      "RETURN NIL",
      "STATIC FUNCTION Helper()",
      "RETURN NIL",
      "PROCEDURE Other",
      "RETURN",
    ].join("\n");
    expect(names(source, ["alltrim"])).toEqual([]);
  });

  it("looks into codeblocks, conditions and continued lines", () => {
    const source = [
      "FUNCTION Main()",
      "   LOCAL b := {|| First() }",
      "   IF .T. .and. Second()",
      "      Eval( b, ;",
      "         Third() )",
      "   ENDIF",
      "RETURN NIL",
    ].join("\n");
    expect(names(source, ["eval"])).toEqual(["First", "Second", "Third"]);
  });

  it("ignores comments, strings, references, macros and directives", () => {
    const source = [
      "#define TWICE( x ) Gone( x )",
      "#xcommand HELLO => ;",
      "   Gone()",
      "FUNCTION Main()",
      "   // Gone()",
      "   /* Gone() */",
      '   x := "Gone()"',
      "   x := @Gone()",
      "   x := &cName()",
      "   IF Empty( x ) ; ENDIF",
      "RETURN NIL",
    ].join("\n");
    expect(names(source, ["empty"])).toEqual([]);
  });

  it("accepts pseudo functions, DLL and external declarations", () => {
    const source = [
      "#xtranslate Twice( <x> ) => ( <x> * 2 )",
      "REQUEST Alpha, Beta",
      "DLL32 FUNCTION Beep( nFreq AS LONG ) AS LONG LIB 'kernel32.dll'",
      "FUNCTION Main()",
      "   Twice( 1 ) ; Alpha() ; Beta() ; Beep( 1 )",
      "RETURN NIL",
    ].join("\n");
    expect(names(source)).toEqual([]);
  });
});

describe("unknown methods", () => {
  const source = [
    "CLASS TBase",
    "   METHOD Show()",
    "ENDCLASS",
    "CLASS TChild FROM TBase",
    "   DATA bAction",
    "   METHOD Save()",
    "ENDCLASS",
    "CLASS TOrphan FROM TNotHere",
    "ENDCLASS",
    "CLASS TDynamic",
    "   ERROR HANDLER OnError()",
    "ENDCLASS",
    "FUNCTION Main( o, p, q )",
    "   o:Save() ; o:Show() ; o:bAction() ; o:ClassName()",
    "   o:Sabe()",
    "   p:Anything()",
    "   q:Anything()",
    "   x:Anything()",
    "RETURN NIL",
  ].join("\n");

  it("reports only when the class and all its parents are known", () => {
    const objects = { o: "tchild", p: "torphan", q: "tdynamic" };
    expect(check(source, [], objects)).toEqual([
      { name: "Sabe", kind: "method", className: "TChild", line: 14, col: 5 },
    ]);
  });
});

describe("settings", () => {
  it("matches names with wildcards, ignoring case", () => {
    const known = nameMatcher(["Imp*", "Foo?", "a.b", 3, " "]);
    expect(["IMPRIMIR", "fooX", "a.b"].every(known)).toBe(true);
    expect(["Simp", "Foo", "axb"].some(known)).toBe(false);
    expect(nameMatcher(undefined)("x")).toBe(false);
  });

  it("defaults to information, listed in the Problems panel", () => {
    expect(parseUnknownCallsSetting(undefined)).toBe("information");
    const call = { name: "Gone", kind: "function" as const, line: 0, col: 0 };
    expect(unknownCallDiagnostics([call], "information")[0]).toMatchObject({
      severity: 3,
      code: "unknown-function",
      message: "Function 'Gone' was not found.",
    });
    expect(unknownCallDiagnostics([call], "off")).toEqual([]);
  });
});
