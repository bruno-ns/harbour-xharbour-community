/**
 * Calls of functions and methods that do not exist, reported while typing.
 *
 * The compiler only checks the syntax of one file, so a mistyped name shows up
 * only when the program is linked or run. Kept free of the LSP connection: what
 * exists is told by the caller.
 *
 * A false alarm is worse than a missed one, so anything that cannot be decided
 * from the source is not reported.
 */
import { ClassInfo } from "./classes";
import { Provider } from "./provider";
import { ClassLookup } from "./typeInference";
import type { UnusedDiagnostic } from "./unused";

export interface UnknownCall {
  name: string;
  kind: "function" | "method";
  /** class of the object, for methods */
  className?: string;
  line: number;
  col: number;
}

export interface CallContext {
  /** a function (or class, or pseudo function) of this name exists */
  functionExists: (nameCmp: string) => boolean;
  /** class of the object before the `:` at `colonCol`, when it can be known */
  classOfObject: (line: number, colonCol: number) => ClassInfo | undefined;
  classes: ClassLookup;
}

/** Words followed by `(` that are part of the language, not calls. */
const LANGUAGE_WORDS = new Set(
  (
    "if iif while for switch case elseif return and or not in field memvar " +
    "nil self super do begin recover until with exit loop try catch end " +
    "function procedure method class data var local static private public " +
    // common.ch, often outside the include folders of the extension
    "isnil isarray isblock ischaracter isdate islogical ismemo isnumber isobject " +
    // std.ch commands whose argument can start with a parenthesis
    "say get picture valid when range to on use seek locate replace skip goto go " +
    "erase rename close store release keyboard wait accept input run restore " +
    "save copy append delete recall index sort count sum average total join set default"
  ).split(" "),
);

/** The name is being declared, not called: `FUNCTION x(`, `METHOD x(`. */
const DECLARATION_BEFORE =
  /\b(?:func(?:t(?:i(?:o(?:n)?)?)?)?|proc(?:e(?:d(?:u(?:r(?:e)?)?)?)?)?|method|classmethod|access|assign|message|handler|constructor|destructor|class|operator)\s+$/i;

/** Messages every object answers (HBObject and xHarbour's TObject). */
const OBJECT_MESSAGES = new Set(
  (
    "new init classname classh classsel isderivedfrom iskindof exec msgnotfound " +
    "error evalexception hasmsg sendmsg super addmethod addclassdata adddata"
  ).split(" "),
);

const CONTINUED = /;\s*(?:\/\/.*|&&.*|\/\*.*\*\/\s*)?$/;

/** The line belongs to a `#...` statement (a rule, a define). */
function isDirective(getLine: (line: number) => string, line: number): boolean {
  let first = line;
  while (first > 0 && CONTINUED.test(getLine(first - 1))) first--;
  return /^\s*#/.test(getLine(first));
}

/**
 * Members of a class and of all its parents, or undefined when a parent is
 * unknown or a class can answer messages that are not written in it.
 */
function closedMembers(
  cls: ClassInfo,
  lookup: ClassLookup,
): Set<string> | undefined {
  const members = new Set<string>();
  const visited = new Set<string>();
  const queue = [cls];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current.nameCmp)) continue;
    visited.add(current.nameCmp);
    if (current.open) return undefined;
    for (const key of current.members.keys()) members.add(key);
    for (const name of current.parents) {
      // a parent is also a message: obj:TParent:Method()
      members.add(name);
      if (name === "hbobject" || name === "tobject") continue;
      const parent = lookup(name);
      if (!parent) return undefined;
      queue.push(parent);
    }
  }
  return members;
}

/** Finds the calls of a parsed `.prg` whose target does not exist. */
export function findUnknownCalls(
  provider: Provider,
  getLine: (line: number) => string,
  context: CallContext,
): UnknownCall[] {
  const found: UnknownCall[] = [];
  for (const nameCmp in provider.references) {
    const refs = provider.references[nameCmp];
    if (!Array.isArray(refs)) continue;
    for (const ref of refs) {
      if (ref.type !== "function" && ref.type !== "method") continue;
      const text = getLine(ref.line);
      const before = text.slice(0, ref.col);
      // only `name(`: `@name()` is a reference and `&name()` a macro
      if (!/^\s*\(/.test(text.slice(ref.col + ref.howWrite.length))) continue;
      if (/[@&]$/.test(before) || DECLARATION_BEFORE.test(before)) continue;
      if (isDirective(getLine, ref.line)) continue;
      const call = { name: ref.howWrite, line: ref.line, col: ref.col };
      if (ref.type === "function") {
        if (LANGUAGE_WORDS.has(nameCmp) || context.functionExists(nameCmp))
          continue;
        found.push({ ...call, kind: "function" });
        continue;
      }
      if (!before.endsWith(":") || OBJECT_MESSAGES.has(nameCmp)) continue;
      const cls = context.classOfObject(ref.line, ref.col - 1);
      if (!cls) continue;
      const members = closedMembers(cls, context.classes);
      if (!members || members.has(nameCmp)) continue;
      found.push({ ...call, kind: "method", className: cls.name });
    }
  }
  return found.sort((a, b) => a.line - b.line || a.col - b.col);
}

/** Turns names with `*` and `?` (`Imp*`) into one test, ignoring case. */
export function nameMatcher(patterns: unknown): (name: string) => boolean {
  const list = (Array.isArray(patterns) ? patterns : [])
    .filter((p): p is string => typeof p === "string" && p.trim() !== "")
    .map((p) =>
      p
        .trim()
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")
        .replace(/\?/g, "."),
    );
  if (list.length === 0) return () => false;
  const re = new RegExp(`^(?:${list.join("|")})$`, "i");
  return (name) => re.test(name);
}

/** Values of `harbour.diagnostics.unknownFunctions`. */
export type UnknownCallsSetting = "off" | "hint" | "information" | "warning";

export const DEFAULT_UNKNOWN_CALLS_SETTING: UnknownCallsSetting = "information";

export function parseUnknownCallsSetting(value: unknown): UnknownCallsSetting {
  return value === "off" ||
    value === "hint" ||
    value === "information" ||
    value === "warning"
    ? value
    : DEFAULT_UNKNOWN_CALLS_SETTING;
}

/** Diagnostic codes, also used by the client for the quick fix. */
export const UNKNOWN_FUNCTION_CODE = "unknown-function";
export const UNKNOWN_METHOD_CODE = "unknown-method";

/** LSP DiagnosticSeverity values. */
const SEVERITY = { warning: 2, information: 3, hint: 4 };

export function unknownCallDiagnostics(
  calls: UnknownCall[],
  setting: UnknownCallsSetting,
): Omit<UnusedDiagnostic, "tags">[] {
  if (setting === "off") return [];
  return calls.map((call) => ({
    range: {
      start: { line: call.line, character: call.col },
      end: { line: call.line, character: call.col + call.name.length },
    },
    severity: SEVERITY[setting],
    code:
      call.kind === "method" ? UNKNOWN_METHOD_CODE : UNKNOWN_FUNCTION_CODE,
    source: "harbour",
    message:
      call.kind === "method"
        ? `Method '${call.name}' was not found in class '${call.className}'.`
        : `Function '${call.name}' was not found.`,
  }));
}
