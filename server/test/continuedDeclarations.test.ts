import { Provider } from "../src/provider";
import { findInfo } from "./helpers";

function parse(source: string): Provider {
  const p = new Provider(false);
  p.parseString(source, "file:///test.prg");
  return p;
}

describe("declarations continued with ;", () => {
  it.each(["local", "static", "private", "public"])(
    "declares the first name of each %s line",
    (keyword) => {
      const p = parse(
        `PROCEDURE Main()\n   ${keyword} nOne := 1,;\n      nTwo := Pad( "a", 2 ), nThree,; // why\n      nFour\nRETURN\n`,
      );
      for (const [name, line] of [["nOne", 1], ["nTwo", 2], ["nThree", 2], ["nFour", 3]] as const)
        expect([name, findInfo(p, name)?.startLine]).toEqual([name, line]);
    },
  );

  it("declares the module statics and memvars of a continued line", () => {
    const p = parse("STATIC s_one,;\n   s_two\nMEMVAR m_one, ;\n   m_two\n");
    expect(findInfo(p, "s_two")?.kind).toBe("static");
    expect(findInfo(p, "m_two")?.kind).toBe("memvar");
  });

  it("does not declare the names of a second command of the same line", () => {
    const p = parse('PROCEDURE Main()\n   local a ; b := ";"\nRETURN\n');
    expect(findInfo(p, "a")).toBeDefined();
    expect(findInfo(p, "b")).toBeUndefined();
  });
});
