/**
 * Columns of the FiveWin XBROWSE (xbrowse.ch) and the values of the browse
 * written as members (`oBrw:nRowHeight := 24`). Labels between `%` are keys
 * of the translated texts.
 */
import type { GridColumnProperty, GridSpec } from "./gridColumns";

const label = (key: string) => `%harbour.designer.grid.${key}%`;
const group = (key: string) => `%harbour.designer.grid.group.${key}%`;

const GENERAL = group("general");
const EDITING = group("editing");
const APPEARANCE = group("appearance");
const FOOTER = group("footer");

/** `bClrStd`, `bClrSelFocus`...: the text and the background are one block. */
function colorPair(
  member: string,
  textName: string,
  backName: string,
  textDefault: string,
  backDefault: string,
  section: string,
  labelPrefix: string,
  preview: boolean,
): GridColumnProperty[] {
  return [
    {
      name: textName,
      label: label(`${labelPrefix}Text`),
      group: section,
      valueType: "number",
      code: `{col}:${member} := {|| { {value|${textDefault}}, {${backName}|${backDefault}} } }`,
      ...(preview ? { preview: "foreColor" as const } : {}),
    },
    {
      name: backName,
      label: label(`${labelPrefix}Back`),
      group: section,
      valueType: "number",
      code: `{col}:${member} := {|| { {${textName}|${textDefault}}, {value|${backDefault}} } }`,
      ...(preview ? { preview: "backColor" as const } : {}),
    },
  ];
}

const image = (name: string, key: string): GridColumnProperty => ({
  name,
  label: label(key),
  group: APPEARANCE,
  kind: "text",
  code: "{col}:AddResource( {value} )",
});

export const XBROWSE_GRID: GridSpec = {
  styles: ["command", "lines"],
  command: "ADD COLUMN {col} TO XBROWSE {grid} {clauses}",
  columnVar: "oCol",
  column: "{grid}:aCols[ {n} ]",
  includes: ["xbrowse.ch"],
  data: [
    {
      name: "array",
      label: label("dataArray"),
      clause: "ARRAY {source}",
      value: "{source}[ {grid}:nArrayAt, {field} ]",
      onEdit: "{|oColumn, xValue, nKey| IIF( oColumn != NIL .AND. nKey != VK_ESCAPE, {value} := xValue, NIL ) }",
      declare: "{}",
    },
    {
      name: "hash",
      label: label("dataHash"),
      clause: "ARRAY {source}",
      value: "{source}[ {grid}:nArrayAt ][ '{field}' ]",
      onEdit: "{|oColumn, xValue, nKey| IIF( oColumn != NIL .AND. nKey != VK_ESCAPE, {value} := xValue, NIL ) }",
      declare: "{}",
    },
    {
      name: "alias",
      label: label("dataAlias"),
      clause: "ALIAS '{source}'",
      value: "{source}->{field}",
      onEdit:
        "{|oColumn, xValue, nKey| IIF( oColumn != NIL .AND. nKey != VK_ESCAPE .AND. {source}->( RLock() ), ( {value} := xValue, {source}->( DBUnlock() ) ), NIL ) }",
    },
    { name: "query", label: label("dataQuery"), clause: "DATASOURCE {source}", value: "{source}:{field}" },
  ],
  arrays: {
    data: { clause: "FIELDS" },
    headers: { clause: "HEADERS", empty: "''" },
    sizes: { clause: "FIELDSIZES", empty: "100" },
  },
  properties: [
    { name: "FIELD", label: label("field"), group: GENERAL, preview: "field", clause: "DATA {value}", array: "data" },
    { name: "HEADER", label: label("header"), group: GENERAL, kind: "text", preview: "header", clause: "HEADER {value}", array: "headers" },
    { name: "SIZE", label: label("width"), group: GENERAL, valueType: "number", preview: "width", clause: "SIZE {value}", array: "sizes" },
    {
      name: "ALIGN",
      label: label("align"),
      group: GENERAL,
      kind: "choice",
      values: ["LEFT", "CENTER", "RIGHT"],
      preview: "align",
      clause: "ALIGN {value}",
      code: ["{col}:nHeadStrAlign := AL_{value}", "{col}:nDataStrAlign := AL_{value}", "{col}:nFootStrAlign := AL_{value}"],
    },
    { name: "PICTURE", label: label("picture"), group: GENERAL, kind: "text", preview: "picture", clause: "PICTURE {value}", code: "{col}:cEditPicture := {value}" },
    { name: "ORDER", label: label("order"), group: GENERAL, kind: "text", clause: "ORDER {value}", code: "{col}:cSortOrder := {value}" },
    { name: "HIDE", label: label("hidden"), group: GENERAL, kind: "flag", preview: "hidden", clause: "HIDE", code: "{col}:lHide := .T." },
    { name: "FIXED_WIDTH", label: label("fixedWidth"), group: GENERAL, kind: "flag", code: "{col}:lAllowSizing := .F." },

    { name: "EDITABLE", label: label("editable"), group: EDITING, kind: "flag", preview: "edit", clause: "EDITABLE", code: "{col}:nEditType := EDIT_GET" },
    {
      name: "OPTIONS",
      label: label("options"),
      group: EDITING,
      preview: "options",
      code: ["{col}:nEditType := EDIT_LISTBOX", "{col}:aEditListTxt := {value}"],
    },
    {
      name: "EDIT_TYPE",
      label: label("editType"),
      group: EDITING,
      kind: "choice",
      values: ["EDIT_GET", "EDIT_GET_LISTBOX", "EDIT_BUTTON", "EDIT_GET_BUTTON", "EDIT_DATE", "EDIT_TIME"],
      code: "{col}:nEditType := {value}",
    },
    {
      name: "WHEN",
      label: label("when"),
      group: EDITING,
      kind: "expression",
      clause: "WHEN {value}",
      code: "{col}:bEditWhen := {|| {value} }",
      function: { params: "", value: "{name}()", returns: ".T." },
    },
    {
      name: "VALID",
      label: label("valid"),
      group: EDITING,
      kind: "expression",
      clause: "VALID {value}",
      code: "{col}:bEditValid := {|| {value} }",
      function: { params: "", value: "{name}()", returns: ".T." },
    },
    {
      name: "ON EDIT",
      label: label("onEdit"),
      group: EDITING,
      kind: "expression",
      clause: "ON EDIT {value}",
      code: "{col}:bOnPostEdit := {value}",
      function: { params: "oCol, xValue, nKey", value: "{|oCol, xValue, nKey| {name}( oCol, xValue, nKey ) }" },
    },

    ...colorPair("bClrStd", "TEXT_COLOR", "BACK_COLOR", "CLR_BLACK", "CLR_WHITE", APPEARANCE, "color", true),
    ...colorPair("bClrSelFocus", "SEL_TEXT_COLOR", "SEL_BACK_COLOR", "CLR_WHITE", "CLR_BLUE", APPEARANCE, "selColor", false),
    ...colorPair("bClrHeader", "HEAD_TEXT_COLOR", "HEAD_BACK_COLOR", "CLR_BLACK", "CLR_HGRAY", APPEARANCE, "headColor", false),
    { name: "FONT", label: label("font"), group: APPEARANCE, valueType: "object", code: "{col}:oDataFont := {value}" },
    { name: "CHECK", label: label("check"), group: APPEARANCE, kind: "flag", preview: "check", code: "{col}:SetCheck()" },
    image("BITMAP1", "bitmap1"),
    image("BITMAP2", "bitmap2"),
    { name: "BMPDATA", label: label("bmpData"), group: APPEARANCE, kind: "expression", code: "{col}:bBmpData := {|| {value} }" },

    {
      name: "TOTAL",
      label: label("total"),
      group: FOOTER,
      kind: "flag",
      preview: "total",
      gridFlag: "FOOTERS",
      gridAfter: "{grid}:MakeTotals()",
      code: "{col}:nFooterType := AGGR_SUM",
    },
    {
      name: "FOOTER",
      label: label("footerText"),
      group: FOOTER,
      kind: "text",
      gridFlag: "FOOTERS",
      clause: "FOOTER {value}",
      code: "{col}:cFooter := {value}",
    },
  ],
};

const member = (p: GridColumnProperty): GridColumnProperty => p;
const choice = (name: string, key: string, values: string[], code: string): GridColumnProperty =>
  member({ name, label: label(key), kind: "choice", values, code });

/** Values of the browse itself, after its REDEFINE. */
export const XBROWSE_MEMBERS: GridColumnProperty[] = [
  member({ name: "ROW_HEIGHT", label: label("rowHeight"), valueType: "number", code: "{grid}:nRowHeight := {value}" }),
  choice(
    "MARQUEE",
    "marquee",
    ["MARQSTYLE_DOTEDCELL", "MARQSTYLE_SOLIDCELL", "MARQSTYLE_HIGHLCELL", "MARQSTYLE_HIGHLROWRC", "MARQSTYLE_HIGHLROW", "MARQSTYLE_HIGHLWIN7"],
    "{grid}:nMarqueeStyle := {value}",
  ),
  choice("ROW_LINES", "rowLines", ["LINESTYLE_NOLINES", "LINESTYLE_BLACK", "LINESTYLE_DARKGRAY", "LINESTYLE_LIGHTGRAY"], "{grid}:nRowDividerStyle := {value}"),
  choice("COLUMN_LINES", "columnLines", ["LINESTYLE_NOLINES", "LINESTYLE_BLACK", "LINESTYLE_DARKGRAY", "LINESTYLE_LIGHTGRAY"], "{grid}:nColDividerStyle := {value}"),
  ...colorPair("bClrStd", "ROW_TEXT_COLOR", "ROW_BACK_COLOR", "CLR_BLACK", "CLR_WHITE", "", "rowColor", false),
  ...colorPair("bClrSelFocus", "ROW_SEL_TEXT_COLOR", "ROW_SEL_BACK_COLOR", "CLR_WHITE", "CLR_BLUE", "", "rowSelColor", false),
  member({ name: "NO_RECORD_SELECTOR", label: label("noRecordSelector"), kind: "flag", code: "{grid}:lRecordSelector := .F." }),
  member({ name: "NO_COLUMN_SWAP", label: label("noColumnSwap"), kind: "flag", code: "{grid}:lAllowColSwapping := .F." }),
  member({
    name: "ON ENTER",
    label: label("onEnter"),
    kind: "expression",
    code: "{grid}:bKeyDown := {|nKey| IIF( nKey == VK_RETURN, {value}, NIL ) }",
  }),
];
