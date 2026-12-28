/**
 * Columns of a grid (XBROWSE, or a browse of a library): how they are written
 * in the `.prg` and how they are read back from it.
 *
 * Everything that is specific to a command comes from the `grid` of the
 * component (`GridSpec`), so a library describes its own browse in its JSON.
 * A column is a set of values (`{"FIELD":"name","SIZE":"120"}`); each value
 * has a property that says how it becomes code:
 *
 *  - `clause`: words of the command of the column (`SIZE {value}`);
 *  - `code`: a line about the column (`{col}:lHide := .T.`);
 *  - `array`: an item of a list clause of the command of the grid (`SIZES`).
 *
 * The values starting with `_` are internal: `_extra` keeps the lines written
 * by hand that no property describes, so they survive the next generation.
 */
import type { ComponentProperty } from "./library";
import { codeOf } from "./library";

/** A column of a grid: clause → value, as typed in the designer. */
export type GridColumn = Record<string, string>;

/** How the columns are written. */
export type GridStyle =
  /** one command for each column */
  | "command"
  /** list clauses in the command of the grid, and a line for each other value */
  | "lines"
  /** list clauses only; a column that needs more switches all to `command` */
  | "arrays";

export interface GridColumnProperty extends ComponentProperty {
  /** text shown in the designer (default: the name) */
  label?: string;
  /** section of the properties of a column */
  group?: string;
  /** words in the command of the column: `SIZE {value}`, `EDITABLE` */
  clause?: string;
  /** line or lines about the column: `{col}:bClrStd := {|| { {value}, {BACK|CLR_WHITE} } }` */
  code?: string | string[];
  /** name of the list of `arrays` that receives the value */
  array?: string;
  /** clause added to the command of the grid when a column has the value */
  gridFlag?: string;
  /** line written after the columns when a column has the value: `{grid}:MakeTotals()` */
  gridAfter?: string;
  /** what the designer draws with the value */
  preview?: "field" | "header" | "width" | "align" | "picture" | "foreColor" | "backColor" | "check" | "options" | "edit" | "total" | "hidden";
  /**
   * the designer can create a function for the value: `params` of the
   * function, `value` written in the clause (`{name}` is the function) and
   * what it `returns`
   */
  function?: { params: string; value: string; returns?: string };
}

/** A list clause of the command of the grid that holds one item per column. */
export interface GridArray {
  /** `FIELDS`, `HEADERS`, `SIZES` */
  clause: string;
  /** the list goes between `{ }` */
  wrap?: boolean;
  /** item of a column without the value (default `NIL`) */
  empty?: string;
}

/** A kind of data of the grid: array, alias, query... */
export interface GridData {
  name: string;
  label?: string;
  /** clause of the command of the grid: `ARRAY {source}` */
  clause: string;
  /** value of a column: `{source}[ {grid}:nArrayAt, {field} ]` */
  value: string;
  /** block that stores an edited value, when the column does not give one */
  onEdit?: string;
  /** initial value of the source declared as LOCAL (`{}`); absent: not declared */
  declare?: string;
}

export interface GridSpec {
  /** styles offered; the first one is the default */
  styles: GridStyle[];
  /** command of a column: `ADD COLUMN {col} TO XBROWSE {grid} {clauses}` */
  command: string;
  /** variable that receives the column of a command (default `oCol`) */
  columnVar?: string;
  /** column in the `lines` style: `{grid}:aCols[ {n} ]` */
  column?: string;
  /** kinds of data; without it the value of a column is its clause */
  data?: GridData[];
  arrays?: Record<string, GridArray>;
  /** `#include` lines needed by the commands of the columns */
  includes?: string[];
  properties: GridColumnProperty[];
}

/** The grid being written or read. */
export interface GridContext {
  spec: GridSpec;
  /** variable of the grid */
  grid: string;
  style: GridStyle;
  /** kind and source of the data (`_data`, `_source` of the control) */
  data?: string;
  source?: string;
  /** the source is declared by the designer, unless the user declares it (`_declare`) */
  declare?: boolean;
}

export interface GridCode {
  /** clauses added to the command of the grid */
  clauses: string[];
  /**
   * lines written after the command of the grid, as they go to the file: a
   * comment for each column and one clause or two on each line
   */
  lines: string[];
  /** lines about the grid itself (`gridAfter`) */
  settings: string[];
  /** list clauses among `clauses`, with their items aligned, one for each line */
  lists: { clause: string; aligned: string }[];
  /** variable of the columns used by the lines, to declare */
  columnVar?: string;
  /** variable of the data, to declare with this value */
  declare?: { name: string; init: string };
}

/** `{value}`, `{col}`, `{BACK|CLR_WHITE}`: a name right after the brace. */
const PLACEHOLDER = /\{([A-Za-z_]\w*)(?:\|([^{}]*))?\}/g;

const isFilled = (column: GridColumn, p: GridColumnProperty): boolean => {
  const v = (column[p.name] ?? "").trim();
  if (p.kind === "flag") return v === "true" || v === ".T.";
  return v !== "";
};

export const styleOf = (spec: GridSpec, wanted: string | undefined): GridStyle =>
  spec.styles.find((s) => s === wanted) ?? spec.styles[0] ?? "command";

export const dataOf = (spec: GridSpec, wanted: string | undefined): GridData | undefined =>
  spec.data?.find((d) => d.name === wanted) ?? spec.data?.[0];

const dataProperty = (spec: GridSpec): GridColumnProperty | undefined =>
  spec.data ? spec.properties.find((p) => p.preview === "field") : undefined;

const columnVarOf = (spec: GridSpec) => spec.columnVar ?? "oCol";

/** Replaces the placeholders; a name without value uses its default. */
function fill(template: string, values: (name: string) => string | undefined): string {
  return template.replace(PLACEHOLDER, (whole, name: string, fallback: string | undefined) => {
    const v = values(name);
    return v !== undefined && v !== "" ? v : fallback ?? whole;
  });
}

/** Code of the value of a column, as written in the `.prg`. */
function columnCode(ctx: GridContext, column: GridColumn, n: number, name: string): string {
  const p = ctx.spec.properties.find((x) => x.name === name);
  if (!p) return "";
  if (p !== dataProperty(ctx.spec)) return isFilled(column, p) ? codeOf(p, column[p.name].trim()) : "";
  const value = (column[p.name] ?? "").trim();
  if (value.startsWith("=")) return value.substring(1).trim();
  const data = dataOf(ctx.spec, ctx.data);
  if (!data) return value;
  return fill(data.value, (key) =>
    key === "source" ? ctx.source || "aDados" : key === "grid" ? ctx.grid : key === "n" ? String(n) : key === "field" ? value || String(n) : undefined,
  );
}

function templateValues(ctx: GridContext, column: GridColumn, n: number, own: string, col: string) {
  return (name: string): string | undefined => {
    if (name === "col") return col;
    if (name === "grid") return ctx.grid;
    if (name === "n") return String(n);
    return columnCode(ctx, column, n, name === "value" ? own : name);
  };
}

/**
 * Lines about the values of the grid itself (row colours, row height): the
 * properties with `code`, where `{grid}` and `{col}` are the grid.
 */
export function memberLines(properties: GridColumnProperty[], values: GridColumn, grid: string): string[] {
  const ctx: GridContext = { spec: { styles: [], command: "", properties }, grid, style: "command" };
  return [...codeLines(ctx, values, 1, grid, () => false), ...extraLines(values)];
}

/** The values of the grid itself read from its lines; unknown lines go to `_extra`. */
export function readMembers(properties: GridColumnProperty[], grid: string, statements: string[], parsers: GridParsers): GridColumn {
  const ctx: GridContext = { spec: { styles: [], command: "", properties }, grid, style: "command" };
  const values: GridColumn = {};
  for (const statement of statements)
    if (!readLine(ctx, values, 1, statement, grid, parsers))
      values._extra = values._extra ? `${values._extra}\n${statement}` : statement;
  return values;
}

/** Lines of a column about the values without a clause, each written once. */
function codeLines(ctx: GridContext, column: GridColumn, n: number, col: string, skip: (p: GridColumnProperty) => boolean): string[] {
  const lines: string[] = [];
  const data = dataProperty(ctx.spec);
  for (const p of ctx.spec.properties) {
    if (p === data || skip(p) || !isFilled(column, p)) continue;
    for (const template of ([] as string[]).concat(p.code ?? [])) {
      const line = fill(template, templateValues(ctx, column, n, p.name, col));
      if (!lines.includes(line)) lines.push(line);
    }
  }
  return lines;
}

/** Values of the column, with the block that stores what is edited in the data. */
function withOnEdit(ctx: GridContext, column: GridColumn, n: number): GridColumn {
  const data = dataOf(ctx.spec, ctx.data);
  const editable = ctx.spec.properties.find((p) => p.preview === "edit" && p.kind === "flag");
  const onEdit = ctx.spec.properties.find((p) => p.name === "ON EDIT");
  if (!data?.onEdit || !onEdit || !editable || !isFilled(column, editable) || isFilled(column, onEdit)) return column;
  const value = columnCode(ctx, column, n, dataProperty(ctx.spec)!.name);
  return { ...column, [onEdit.name]: fill(data.onEdit, (k) => (k === "value" ? value : k === "source" ? ctx.source || "aDados" : undefined)) };
}

const extraLines = (column: GridColumn): string[] => (column._extra ?? "").split("\n").filter((l) => l.trim() !== "");

/** The `arrays` style only holds values that have a list; otherwise, commands. */
function effectiveStyleOf(ctx: GridContext, columns: GridColumn[]): GridStyle {
  if (ctx.style !== "arrays") return ctx.style;
  const needsMore = columns.some(
    (c) => extraLines(c).length > 0 || ctx.spec.properties.some((p) => !p.array && isFilled(c, p)),
  );
  return needsMore ? "command" : "arrays";
}

/** Comment above the lines of a column: its position and its title. */
function columnTitle(spec: GridSpec, column: GridColumn, n: number): string {
  const shown = (preview: GridColumnProperty["preview"]) => {
    const p = spec.properties.find((x) => x.preview === preview);
    return p ? (column[p.name] ?? "").replace(/^=/, "").replace(/&/g, "").trim() : "";
  };
  const title = shown("header") || shown("field");
  return title && title !== String(n) ? `// ${n} - ${title}` : `// ${n}`;
}

/** Values that stay together on the line of the title of the column. */
const APPEARANCE = new Set<string>(["header", "width", "align", "picture"]);

/** Longer than this, a code block is written in two lines. */
const LONG_LINE = 100;

/** `{|a, b| body }` too long for a line: the body goes to the next one. */
function breakBlock(line: string): string[] {
  const block = /^(\s*[^{]*\{\s*\|[^|]*\|)\s*(.+)$/.exec(line);
  if (!block || line.length <= LONG_LINE) return [line];
  return [`${block[1]} ;`, " ".repeat(line.indexOf("{") + 1) + block[2]];
}

/** The command of a column in several lines, continued with `;`. */
function commandLines(command: string, parts: string[]): string[] {
  const [head, tail] = command.split("{clauses}").map((t) => t.replace(/\s{2,}/g, " ").trim());
  const all = tail ? [...parts, tail] : parts;
  const lines = [head, ...all.map((p) => "    " + p)];
  const continued = lines.map((l, i) => (i < lines.length - 1 ? `${l} ;` : l));
  return continued.flatMap((l) => {
    if (!l.endsWith(";")) return breakBlock(l);
    const broken = breakBlock(l.slice(0, -2));
    broken[broken.length - 1] += " ;";
    return broken;
  });
}

/** List clauses with the names and the items of each column one under the other. */
function alignedLists(lists: { name: string; items: string[]; wrap?: boolean }[]): string[] {
  const nameWidth = Math.max(0, ...lists.map((l) => l.name.length));
  const widths: number[] = [];
  for (const list of lists) list.items.forEach((item, i) => (widths[i] = Math.max(widths[i] ?? 0, item.length)));
  // long expressions are not padded: the lines would only get wider
  const aligned = widths.reduce((sum, w) => sum + w + 2, 0) <= LONG_LINE;
  return lists.map(({ name, items, wrap }) => {
    const row = items.map((item, i) => (aligned && i < items.length - 1 ? `${item},`.padEnd(widths[i] + 1) : item + (i < items.length - 1 ? "," : ""))).join(" ");
    return `${name.padEnd(nameWidth)} ${wrap ? `{ ${row} }` : row}`;
  });
}

/** The code of the columns of a grid. */
export function gridCode(ctx: GridContext, columns: GridColumn[]): GridCode {
  const { spec, grid } = ctx;
  const style = effectiveStyleOf(ctx, columns);
  const clauses: string[] = [];
  const lines: string[] = [];
  const settings: string[] = [];
  const lists: { name: string; items: string[]; wrap?: boolean }[] = [];
  const listClauses: string[] = [];
  let columnVar: string | undefined;

  const data = dataOf(spec, ctx.data);
  if (data) clauses.push(fill(data.clause, (k) => (k === "source" ? ctx.source || "aDados" : undefined)));

  if (style !== "command") {
    for (const [key, array] of Object.entries(spec.arrays ?? {})) {
      const p = spec.properties.find((x) => x.array === key);
      if (!p) continue;
      const isData = p === dataProperty(spec);
      if (!isData && !columns.some((c) => isFilled(c, p))) continue;
      const items = columns.map((c, i) => columnCode(ctx, c, i + 1, p.name) || array.empty || "NIL");
      const clause = `${array.clause} ${array.wrap ? `{ ${items.join(", ")} }` : items.join(", ")}`;
      clauses.push(clause);
      listClauses.push(clause);
      lists.push({ name: array.clause, items, wrap: array.wrap });
    }
  }
  for (const p of spec.properties)
    if (p.gridFlag && !clauses.includes(p.gridFlag) && columns.some((c) => isFilled(c, p))) clauses.push(p.gridFlag);

  columns.forEach((original, i) => {
    const n = i + 1;
    const column = withOnEdit(ctx, original, n);
    if (style === "command") {
      const data: string[] = [];
      const appearance: string[] = [];
      const behavior: string[] = [];
      const parts: string[] = [];
      for (const p of spec.properties) {
        if (!p.clause) continue;
        if (p !== dataProperty(spec) && !isFilled(column, p)) continue;
        const part = fill(p.clause, templateValues(ctx, column, n, p.name, ""));
        if (parts.includes(part)) continue;
        parts.push(part);
        if (p === dataProperty(spec) || p.preview === "field") data.push(part);
        else if (p.preview && APPEARANCE.has(p.preview)) appearance.push(part);
        else behavior.push(part);
      }
      const after = codeLines(ctx, column, n, columnVarOf(spec), (p) => !!p.clause);
      const extra = extraLines(column);
      const needsVar = after.length > 0 || extra.length > 0;
      if (needsVar) columnVar = columnVarOf(spec);
      const command = spec.command.replace("{col} ", needsVar ? `${columnVarOf(spec)} ` : "").replace("{grid}", grid);
      const written = commandLines(command, [...data, appearance.join(" "), ...behavior].filter((p) => p !== ""));
      // the lines about the column stay under its command
      lines.push("", columnTitle(spec, column, n), ...written, ...[...after, ...extra].map((l) => "    " + l));
      return;
    }
    const col = fill(spec.column ?? "{grid}:aCols[ {n} ]", (k) => (k === "grid" ? grid : k === "n" ? String(n) : undefined));
    const about = [...(style === "lines" ? codeLines(ctx, column, n, col, (p) => !!p.array) : []), ...extraLines(column)];
    if (about.length > 0) lines.push("", columnTitle(spec, column, n), ...about);
  });

  for (const p of spec.properties) {
    if (!p.gridAfter || !columns.some((c) => isFilled(c, p))) continue;
    const line = p.gridAfter.replace("{grid}", grid);
    if (!settings.includes(line)) settings.push(line);
  }
  const aligned = alignedLists(lists);
  const source = ctx.source || "aDados";
  const declare = data?.declare && ctx.declare !== false && /^[A-Za-z_]\w*$/.test(source) ? { name: source, init: data.declare } : undefined;
  return { clauses, lines, settings, lists: listClauses.map((clause, i) => ({ clause, aligned: aligned[i] })), columnVar, ...(declare ? { declare } : {}) };
}

/** Clause names of the command of the grid that belong to the columns. */
export function gridClauseNames(spec: GridSpec): string[] {
  const names = new Set<string>();
  for (const d of spec.data ?? []) names.add(d.clause.split(/\s+/)[0]);
  for (const a of Object.values(spec.arrays ?? {})) names.add(a.clause);
  for (const p of spec.properties) if (p.gridFlag) names.add(p.gridFlag);
  return [...names];
}

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Character that stands for a comma inside `( )`, `[ ]` or a string. */
const COMMA = "\u0001";

/** Hides the commas that do not separate the values of a template (`RGB( 1, 2, 3 )`). */
function protect(text: string): string {
  let out = "";
  let quote = "";
  let depth = 0;
  for (const c of text) {
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === "'" || c === '"') quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    out += c === "," && (quote || depth > 0) ? COMMA : c;
  }
  return out;
}

const restore = (text: string) => text.split(COMMA).join(",");

/**
 * A regular expression that reads what a template wrote, ignoring case and
 * spacing; `names` are the placeholders captured, in order.
 */
function templateRegex(template: string, fixed: Record<string, string>): { regex: RegExp; names: string[] } {
  const names: string[] = [];
  const literal = (text: string) =>
    text
      .split(/\s+/)
      .map((w) => w.split(/([^A-Za-z0-9_]+)/).filter((s) => s).map(escapeRegex).join("\\s*"))
      .join("\\s*");
  let source = "";
  let last = 0;
  const hidden = protect(template);
  hidden.replace(PLACEHOLDER, (whole, name: string, _fallback: string | undefined, at: number) => {
    source += literal(hidden.substring(last, at));
    if (fixed[name] !== undefined) source += literal(fixed[name]);
    else {
      names.push(name);
      source += "([\\s\\S]+?)";
    }
    last = at + whole.length;
    return whole;
  });
  source += literal(hidden.substring(last));
  return { regex: new RegExp(`^\\s*${source}\\s*$`, "i"), names };
}

/** Defaults written in a template, by placeholder. */
function defaultsOf(template: string): Record<string, string> {
  const out: Record<string, string> = {};
  template.replace(PLACEHOLDER, (whole, name: string, fallback: string | undefined) => {
    if (fallback !== undefined) out[name] = fallback;
    return whole;
  });
  return out;
}

export interface GridParsers {
  /** the value typed in the designer for the code of a clause */
  stored: (p: ComponentProperty, code: string) => string;
  /** values of the clauses of a statement, by clause name */
  clauses: (statement: string, properties: ComponentProperty[], stops: string[]) => Map<string, string>;
  /** items of a list separated by commas */
  split: (text: string) => string[];
}

export interface GridRead {
  columns: GridColumn[];
  /** commands of columns found */
  commands: number;
  /** statements that are about a column: the caller does not treat them as its own */
  used: Set<string>;
}

/** Field typed in the designer for the value of a column read from the code. */
function fieldOf(ctx: GridContext, code: string, n: number): string {
  const data = dataOf(ctx.spec, ctx.data);
  if (!data) return code;
  const { regex, names } = templateRegex(data.value, { grid: ctx.grid, source: ctx.source || "aDados", n: String(n) });
  const found = regex.exec(protect(code));
  if (!found) return "=" + code;
  if (names.length === 0) return "";
  const field = restore(found[names.indexOf("field") + 1]).trim();
  if (!/^\w+$/.test(field)) return "=" + code;
  return field === String(n) ? "" : field;
}

const sameCode = (a: string, b: string) => a.replace(/\s+/g, "").toLowerCase() === b.replace(/\s+/g, "").toLowerCase();

/** Reads a line about a column into its values; false when no property wrote it. */
function readLine(ctx: GridContext, column: GridColumn, n: number, statement: string, col: string, parsers: GridParsers): boolean {
  let matched = false;
  for (const p of ctx.spec.properties) {
    for (const template of ([] as string[]).concat(p.code ?? [])) {
      const { regex, names } = templateRegex(template, { col, grid: ctx.grid, n: String(n) });
      const found = regex.exec(protect(statement));
      if (!found) continue;
      // two properties with the same line (two images): the next one takes it
      if (names.includes("value") && column[p.name] !== undefined) continue;
      matched = true;
      if (names.length === 0) {
        if (p.kind === "flag") column[p.name] = "true";
        continue;
      }
      const defaults = defaultsOf(template);
      names.forEach((name, i) => {
        const target = ctx.spec.properties.find((x) => x.name === (name === "value" ? p.name : name));
        const code = restore(found[i + 1]).trim();
        if (!target || (defaults[name] !== undefined && sameCode(defaults[name], code))) return;
        column[target.name] = parsers.stored(target, code);
      });
    }
    if (matched) return true;
  }
  return false;
}

/** The block `withOnEdit` writes is not a value of the column. */
function withoutOnEdit(ctx: GridContext, column: GridColumn, n: number): GridColumn {
  if (column["ON EDIT"] === undefined) return column;
  const { ["ON EDIT"]: written, ...rest } = column;
  const automatic = withOnEdit(ctx, rest, n)["ON EDIT"];
  return automatic !== undefined && sameCode(automatic, written) ? rest : column;
}

/**
 * Reads the columns from the statements of a region: `command` is the one of
 * the grid and `statements` all the statements of the region.
 */
export function readGrid(ctx: GridContext, command: string, statements: string[], parsers: GridParsers, stops: string[] = []): GridRead {
  const { spec, grid } = ctx;
  const used = new Set<string>();
  const columns: GridColumn[] = [];
  const data = dataProperty(spec);
  const columnVar = columnVarOf(spec);

  const arrayProperties: ComponentProperty[] = gridClauseNames(spec).map((name) => ({ name }));
  const names = arrayProperties.map((p) => p.name);
  const fromGrid = parsers.clauses(command, arrayProperties, ["ID", "OF", ...stops.filter((s) => !names.includes(s))]);
  for (const [key, array] of Object.entries(spec.arrays ?? {})) {
    const p = spec.properties.find((x) => x.array === key);
    let list = fromGrid.get(array.clause)?.trim();
    if (!p || !list) continue;
    if (array.wrap) list = list.replace(/^\{/, "").replace(/\}$/, "");
    parsers.split(list).forEach((item, i) => {
      const column = (columns[i] = columns[i] ?? {});
      if (sameCode(item, array.empty ?? "NIL")) return;
      const value = p === data ? fieldOf(ctx, item, i + 1) : parsers.stored(p, item);
      if (value !== "") column[p.name] = value;
    });
  }

  const commandHead = templateRegex(spec.command.replace("{clauses}", "").replace("{col} ", "").trim(), { grid });
  const headSource = commandHead.regex.source.replace(/\\s\*\$$/, "");
  const [before, after] = spec.command.split("{col} ");
  const withVar = after === undefined ? undefined : templateRegex(`${before}${columnVar} ${after.replace("{clauses}", "").trim()}`, { grid });
  const heads = [new RegExp(headSource + "\\b", "i")];
  if (withVar) heads.push(new RegExp(withVar.regex.source.replace(/\\s\*\$$/, "") + "\\b", "i"));

  const clauseProperties = spec.properties.filter((p) => p.clause);
  const named: ComponentProperty[] = clauseProperties.map((p) => {
    const at = p.clause!.indexOf("{");
    const word = (at < 0 ? p.clause! : p.clause!.substring(0, at)).trim();
    return { name: word, kind: at < 0 ? "flag" : undefined };
  });
  const gridName = escapeRegex(grid);
  const onColumnVar = new RegExp(`^${columnVar}\\s*:`, "i");
  const onColumnIndex = new RegExp(`^${gridName}\\s*:\\s*aCols\\s*\\[\\s*(\\d+)\\s*\\]`, "i");
  let current = -1;
  let commands = 0;

  for (const statement of statements) {
    const head = heads.map((r) => r.exec(statement)).find((m) => m);
    if (head) {
      used.add(statement);
      current = commands++;
      const column = (columns[current] = columns[current] ?? {});
      const values = parsers.clauses(statement.substring(head[0].length), named, []);
      clauseProperties.forEach((p, i) => {
        const code = values.get(named[i].name);
        if (code === undefined) return;
        const value = named[i].kind === "flag" ? "true" : p === data ? fieldOf(ctx, code, current + 1) : parsers.stored(p, code);
        if (value !== "") column[p.name] = value;
      });
      continue;
    }
    const indexed = onColumnIndex.exec(statement);
    if (indexed || (current >= 0 && onColumnVar.test(statement))) {
      used.add(statement);
      const i = indexed ? Number(indexed[1]) - 1 : current;
      const column = (columns[i] = columns[i] ?? {});
      const col = indexed
        ? fill(spec.column ?? "{grid}:aCols[ {n} ]", (k) => (k === "grid" ? grid : k === "n" ? String(i + 1) : undefined))
        : columnVar;
      if (!readLine(ctx, column, i + 1, statement, col, parsers))
        column._extra = column._extra ? `${column._extra}\n${statement}` : statement;
      continue;
    }
    if (spec.properties.some((p) => p.gridAfter && sameCode(p.gridAfter.replace("{grid}", grid), statement))) used.add(statement);
  }
  const all = Array.from({ length: columns.length }, (_v, i) => columns[i] ?? {});
  return { columns: all.map((c, i) => withoutOnEdit(ctx, c, i + 1)), commands, used };
}

/** Columns with their keys in the same order, to compare two readings. */
export function comparableColumns(columns: GridColumn[]): string {
  return JSON.stringify(
    columns.map((c) =>
      Object.fromEntries(
        Object.entries(c)
          .filter(([k, v]) => v !== "" && (!k.startsWith("_") || k === "_extra"))
          .sort(([a], [b]) => (a < b ? -1 : 1)),
      ),
    ),
  );
}

/** Functions asked by columns or grids (`_fn_VALID`), to create in the `.prg`. */
export function columnFunctions(properties: GridColumnProperty[], columns: GridColumn[]): { name: string; params: string; returns: string }[] {
  const out: { name: string; params: string; returns: string }[] = [];
  for (const column of columns)
    for (const p of properties) {
      const name = column[`_fn_${p.name}`];
      if (!p.function || !name || !(column[p.name] ?? "").includes(name)) continue;
      if (!out.some((f) => f.name.toLowerCase() === name.toLowerCase()))
        out.push({ name, params: p.function.params, returns: p.function.returns ?? "NIL" });
    }
  return out;
}
