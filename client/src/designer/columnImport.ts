/**
 * Fields of new columns of a grid, read from what the user has at hand: the
 * SELECT of the query (also as written in a `.prg`), a sample of JSON, or
 * names separated by commas.
 */
export interface ImportedField {
  field: string;
  /** the sample says the value is a number */
  numeric?: boolean;
}

const NAME = /^[A-Za-z_][\w.]*$/;

/** Items separated by commas outside parentheses and strings. */
function splitTop(text: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let quote = "";
  let current = "";
  for (const c of text) {
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === "'" || c === '"') quote = c;
    else if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) {
      items.push(current);
      current = "";
      continue;
    }
    current += c;
  }
  items.push(current);
  return items.map((i) => i.trim()).filter((i) => i);
}

/** The SELECT list: from `SELECT` to the `FROM` outside parentheses. */
function selectList(sql: string): string | undefined {
  const select = /\bselect\b(?:\s+distinct\b)?/i.exec(sql);
  if (!select) return undefined;
  const rest = sql.substring(select.index + select[0].length);
  let depth = 0;
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "(") depth++;
    else if (rest[i] === ")") depth--;
    else if (depth === 0 && /^from\b/i.test(rest.substring(i)) && /\W/.test(rest[i - 1] ?? " ")) return rest.substring(0, i);
  }
  return rest;
}

function fromSql(text: string): ImportedField[] {
  // a query written in a .prg: the pieces of the string are joined and comments left out
  const joined = text
    .replace(/(--|\/\/).*$/gm, " ")
    .replace(/["']\s*\+\s*;\s*["']/g, " ")
    .replace(/;\s*$/gm, " ");
  const list = selectList(joined);
  if (!list) return [];
  const fields: ImportedField[] = [];
  for (const item of splitTop(list)) {
    // `expression AS name`, `expression name` or `table.name`
    const alias = /(?:\bas\s+|[\w)\]'"]\s+)["'`]?([A-Za-z_]\w*)["'`]?\s*$/i.exec(item);
    const column = /(?:^|\.)["'`]?([A-Za-z_]\w*)["'`]?$/.exec(item);
    const name = alias?.[1] ?? column?.[1];
    if (name) fields.push({ field: name });
  }
  return fields;
}

/** The first list of objects of a JSON, or the object itself. */
function fromJson(text: string): ImportedField[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return [];
  }
  const queue: unknown[] = [value];
  let record: object | undefined;
  while (queue.length > 0 && !record) {
    const next = queue.shift();
    if (Array.isArray(next)) {
      if (next[0] && typeof next[0] === "object" && !Array.isArray(next[0])) record = next[0] as object;
      else queue.push(...next);
    } else if (next && typeof next === "object") queue.push(...Object.values(next));
  }
  record = record ?? (value && typeof value === "object" && !Array.isArray(value) ? (value as object) : undefined);
  if (!record) return [];
  return Object.entries(record)
    .filter(([, v]) => v === null || typeof v !== "object")
    .map(([field, v]) => ({ field, ...(typeof v === "number" ? { numeric: true } : {}) }));
}

export function importColumns(text: string): ImportedField[] {
  const value = text.trim();
  if (value === "") return [];
  if (/^[[{]/.test(value)) return fromJson(value);
  if (/\bselect\b/i.test(value)) return fromSql(value);
  const names = splitTop(value.replace(/\r?\n/g, ",")).map((n) => n.replace(/^(['"])(.*)\1$/, "$2"));
  return names.length > 0 && names.every((n) => NAME.test(n)) ? names.map((field) => ({ field })) : [];
}
