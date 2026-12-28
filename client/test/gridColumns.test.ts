import { importColumns } from "../src/designer/columnImport";
import { GridSpec } from "../src/designer/gridColumns";
import { BUILTIN_LIBRARIES, DesignerLibrary } from "../src/designer/library";
import { newPrg, updatePrg } from "../src/designer/prgCode";
import { applyToRc, COLUMNS_CLAUSE, compareRegion, regionOf, statementsOf } from "../src/designer/prgSync";
import { parseRc, RcControl, RcDialog, writeDialog } from "../src/designer/rcModel";

const exGrid: GridSpec = {
  styles: ["arrays", "command"],
  command: "ADD EXCOLUMN {col} TO {grid} {clauses}",
  arrays: {
    fields: { clause: "FIELDS", wrap: true, empty: "''" },
    headers: { clause: "HEADERS", wrap: true },
    sizes: { clause: "SIZES", wrap: true },
  },
  properties: [
    { name: "FIELD", kind: "text", preview: "field", clause: "FIELD {value}", array: "fields" },
    { name: "HEADER", kind: "text", preview: "header", clause: "HEADER {value}", array: "headers" },
    { name: "SIZE", preview: "width", clause: "SIZE {value}", array: "sizes" },
    { name: "TOTAL", kind: "flag", clause: "TOTAL" },
    {
      name: "VALID",
      kind: "expression",
      clause: "VALID {value}",
      function: { params: "uValue", value: "{name}( uValue )", returns: ".T." },
    },
    { name: "COLOR", code: "{col}:bClrStd := {|| { {value}, {BACK|CLR_WHITE} } }" },
    { name: "BACK", code: "{col}:bClrStd := {|| { {COLOR|CLR_BLACK}, {value} } }" },
  ],
};

const exLibrary: DesignerLibrary = {
  name: "EX",
  includes: ["ex.ch"],
  components: [
    {
      name: "EXBROWSE",
      className: "TEXBrowse",
      redefine: "REDEFINE EXBROWSE {var} ID {id} OF {dialog}",
      varPrefix: "oBrw",
      grid: exGrid,
      properties: [{ name: "ARRAY", kind: "expression" }, { name: "FIELDS", kind: "textArray" }, { name: "ON CHANGE", kind: "expression" }],
    },
  ],
};

const libraries = [...BUILTIN_LIBRARIES, exLibrary];
const options = { functionName: "TELA_CADASTRO", comment: ["screen"], dialogVar: "oDlg", eol: "\n" };

function screen(component: string, props: Record<string, string>, columns: Record<string, string>[]): RcDialog {
  const control: RcControl = {
    kind: "CONTROL",
    text: "",
    id: "101",
    className: component === "XBROWSE" ? "TxBrowse" : "TEXBrowse",
    style: "WS_CHILD",
    exStyle: "",
    x: 0,
    y: 0,
    width: 200,
    height: 80,
    component,
    props,
    columns,
  };
  return { name: "TELA_CADASTRO", kind: "DIALOG", flags: "", x: 0, y: 0, width: 300, height: 200, helpId: "", options: [], controls: [control], start: 0, end: 0 };
}

const generate = (dialog: RcDialog) => newPrg(dialog, libraries, options);
const sync = (dialog: RcDialog, prg: string, base?: string) =>
  compareRegion(writeDialog(dialog, "\n"), 0, libraries, regionOf(prg, "TELA_CADASTRO")!, base ? regionOf(base, "TELA_CADASTRO") : undefined);

/** Generates, reads back and expects no difference. */
function expectRoundTrip(dialog: RcDialog): string {
  const prg = generate(dialog);
  expect(sync(dialog, prg)).toEqual({ toRc: [], conflicts: [], unknown: [] });
  return prg;
}

/** The statements of the file, each on one line, to check what was written. */
const flat = (prg: string) => statementsOf(prg.split("\n")).join("\n").replace(/ {2,}/g, " ");

/** The `.rc` after the changes written by hand in the `.prg`. */
function broughtBack(dialog: RcDialog, prg: string): RcControl {
  const rc = writeDialog(dialog, "\n");
  const { toRc } = sync(dialog, prg);
  return parseRc(applyToRc(rc, 0, libraries, "oDlg", toRc, "\n"))[0].controls[0];
}

describe("columns in the .rc", () => {
  it("keeps each column in a comment after its control, also an empty one", () => {
    const dialog = screen("EXBROWSE", {}, [{ FIELD: "cad_nome" }, {}]);
    const rc = writeDialog(dialog, "\r\n");
    expect(rc).toContain('// column: {"FIELD":"cad_nome"}\r\n    // column: {}');
    expect(parseRc(rc)[0].controls[0].columns).toEqual([{ FIELD: "cad_nome" }, {}]);
  });
});

describe("XBROWSE columns", () => {
  const columns = [
    { FIELD: "1", HEADER: "Code", SIZE: "60" },
    { FIELD: "2", HEADER: "Value", ALIGN: "RIGHT", PICTURE: "@E 999.99", EDITABLE: "true", TEXT_COLOR: "RGB( 1, 2, 3 )", BACK_COLOR: "CLR_YELLOW" },
    { FIELD: "3", HEADER: "Kind", OPTIONS: "{ { 1, 'A' }, { 2, 'B' } }", CHECK: "true", BITMAP1: "one", BITMAP2: "two" },
    { FIELD: "4", TOTAL: "true", WHEN: "lEdit", VALID: "Check()", HIDE: "true" },
  ];

  it("writes one command for each column and reads it back", () => {
    const prg = expectRoundTrip(screen("XBROWSE", { _data: "array", _source: "aItems" }, columns));
    expect(prg).toContain("LOCAL aItems := {}");
    expect(prg).toContain("REDEFINE XBROWSE oBrw101 ARRAY aItems FOOTERS ID 101 OF oDlg");
    expect(flat(prg)).toContain("ADD COLUMN TO XBROWSE oBrw101 DATA aItems[ oBrw101:nArrayAt, 1 ] HEADER 'Code' SIZE 60");
    expect(prg).toContain("aItems[ oBrw101:nArrayAt, 2 ] := xValue");
    expect(prg).toContain("oCol:bClrStd := {|| { RGB( 1, 2, 3 ), CLR_YELLOW } }");
    expect(prg).toContain("oBrw101:MakeTotals()");
    expect(prg).toContain('#include "xbrowse.ch"');
  });

  it("writes lists and column lines, and reads them back", () => {
    const prg = expectRoundTrip(screen("XBROWSE", { _data: "hash", _source: "aItems", _style: "lines" }, columns));
    expect(flat(prg)).toContain("FIELDS aItems[ oBrw101:nArrayAt ][ '1' ]");
    expect(prg).toContain("oBrw101:aCols[ 2 ]:nDataStrAlign := AL_RIGHT");
  });

  it.each([
    ["alias", "cad", "DATA cad->total"],
    ["query", "oQuery", "DATA oQuery:total"],
  ])("takes the value of a column from the %s", (kind, source, expected) => {
    const prg = expectRoundTrip(screen("XBROWSE", { _data: kind, _source: source }, [{ FIELD: "total", HEADER: "Total" }]));
    expect(prg).toContain(expected);
    expect(prg).not.toContain("LOCAL " + source);
  });

  it("does not declare a source the user declares", () => {
    const prg = generate(screen("XBROWSE", { _source: "aItems", _declare: "false" }, [{ FIELD: "1" }]));
    expect(prg).not.toContain("LOCAL aItems");
  });

  it("writes and reads the values of the browse", () => {
    const dialog = screen("XBROWSE", { ROW_HEIGHT: "22", MARQUEE: "MARQSTYLE_HIGHLROW", "ON ENTER": "Edit()" }, [{ FIELD: "1" }]);
    const prg = expectRoundTrip(dialog);
    expect(prg).toContain("oBrw101:nRowHeight := 22");
    expect(broughtBack(dialog, prg.replace("nRowHeight := 22", "nRowHeight := 30")).props?.ROW_HEIGHT).toBe("30");
  });

  it("keeps the lines written by hand", () => {
    const dialog = screen("XBROWSE", {}, [{ FIELD: "1", HIDE: "true" }, { FIELD: "2", FIXED_WIDTH: "true" }]);
    const edited = generate(dialog).replace("oCol:lAllowSizing := .F.", "oCol:lAllowSizing := .F.\n    oCol:nDataLines := 2\n    oBrw101:lFastEdit := .T.");
    const control = broughtBack(dialog, edited);
    expect(control.columns![1]._extra).toBe("oCol:nDataLines := 2");
    expect(control.props!._extra).toBe("oBrw101:lFastEdit := .T.");
    const again = updatePrg(edited, { ...dialog, controls: [control] }, libraries, options)!;
    expect(again).toContain("oCol:nDataLines := 2");
    expect(again).toContain("oBrw101:lFastEdit := .T.");
  });
});

describe("layout of the generated code", () => {
  it("titles the grid and each column, one clause group on each line", () => {
    const prg = generate(screen("XBROWSE", { _source: "aItems" }, [{ FIELD: "1", HEADER: "Code", SIZE: "60", WHEN: "lEdit" }, { FIELD: "2" }]));
    expect(prg).toContain(
      [
        "    // Grid oBrw101 (XBROWSE)",
        "    REDEFINE XBROWSE oBrw101 ARRAY aItems ID 101 OF oDlg",
        "",
        "    // 1 - Code",
        "    ADD COLUMN TO XBROWSE oBrw101 ;",
        "        DATA aItems[ oBrw101:nArrayAt, 1 ] ;",
        "        HEADER 'Code' SIZE 60 ;",
        "        WHEN lEdit",
        "",
        "    // 2",
      ].join("\n"),
    );
  });

  it("puts the buttons that follow each other under one title", () => {
    const dialog = screen("XBROWSE", {}, [{ FIELD: "1" }]);
    const button = (id: string): RcControl => ({ ...dialog.controls[0], id, kind: "PUSHBUTTON", className: undefined, component: "BUTTON", props: {}, columns: undefined });
    dialog.controls.push(button("501"), button("502"));
    expect(generate(dialog)).toMatch(/\n\n {4}\/\/ Buttons\n {4}REDEFINE BUTTON.*ID 501.*\n {4}REDEFINE BUTTON.*ID 502.*\n/);
  });
});

describe("columns of a browse of a library", () => {
  it("writes lists when every value has one", () => {
    const prg = expectRoundTrip(
      screen("EXBROWSE", { ARRAY: "aItems" }, [{ FIELD: "cad_nome", HEADER: "Name", SIZE: "90" }, { FIELD: "cad_sigla" }]),
    );
    expect(flat(prg)).toContain("FIELDS { 'cad_nome', 'cad_sigla' } HEADERS { 'Name', NIL } SIZES { 90, NIL }");
    expect(prg).not.toContain("ADD EXCOLUMN");
    expect(prg).toContain("SIZES   { 90,         NIL } ;");
  });

  it("writes commands when a column needs more, and creates the asked function", () => {
    const dialog = screen("EXBROWSE", {}, [
      { FIELD: "cad_nome" },
      { FIELD: "total", TOTAL: "true", VALID: "ValidTotal( uValue )", _fn_VALID: "ValidTotal", BACK: "CLR_RED" },
    ]);
    const prg = expectRoundTrip(dialog);
    expect(flat(prg)).toContain("ADD EXCOLUMN TO oBrw101 FIELD 'cad_nome'");
    expect(flat(prg)).toContain("ADD EXCOLUMN oCol TO oBrw101 FIELD 'total' TOTAL VALID ValidTotal( uValue )");
    expect(prg).toContain("oCol:bClrStd := {|| { CLR_BLACK, CLR_RED } }");
    expect(prg).toContain("STATIC FUNCTION ValidTotal( uValue )");
    expect(updatePrg(prg, dialog, libraries, options)!.match(/FUNCTION ValidTotal/g)).toHaveLength(1);
  });

  it("brings the columns changed in the .prg", () => {
    const dialog = screen("EXBROWSE", {}, [{ FIELD: "cad_nome", HEADER: "Name" }]);
    const prg = generate(dialog);
    const edited = prg.replace("HEADERS { 'Name' }", "HEADERS { 'Full name' }");
    expect(sync(dialog, edited, prg).toRc.map((c) => c.clause)).toEqual([COLUMNS_CLAUSE]);
    expect(broughtBack(dialog, edited).columns).toEqual([{ FIELD: "cad_nome", HEADER: "Full name" }]);
  });

  it("leaves the lists typed as clauses alone while the screen has no columns", () => {
    const dialog = screen("EXBROWSE", { FIELDS: "cad_nome, cad_sigla" }, []);
    expectRoundTrip(dialog);
  });
});

describe("columns from what the user has", () => {
  const fields = (text: string) => importColumns(text).map((f) => f.field);

  it("reads the names of a SELECT, also as written in a .prg", () => {
    expect(fields("SELECT c.cad_nome, COUNT( x, y ) AS total, (SELECT 1 FROM b) second FROM schema.tabela_cadastro c")).toEqual(["cad_nome", "total", "second"]);
    expect(fields('cSql := "SELECT cad_nome, " + ;\n   "cad_sigla FROM schema.tabela_cadastro"')).toEqual(["cad_nome", "cad_sigla"]);
  });

  it("reads the first list of objects of a JSON", () => {
    expect(importColumns('{"data":[{"name":"a","value":1,"tags":[]}]}')).toEqual([{ field: "name" }, { field: "value", numeric: true }]);
  });

  it("reads names separated by commas and ignores other text", () => {
    expect(fields("cad_nome, cad_sigla")).toEqual(["cad_nome", "cad_sigla"]);
    expect(fields("this is a sentence")).toEqual([]);
  });
});
