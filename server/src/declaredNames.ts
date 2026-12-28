/**
 * Names that a line of code makes available without being a routine the parser
 * records: `#translate` / `#define` pseudo functions, `REQUEST` / `EXTERNAL`,
 * DLL and C functions, methods added to a class from outside.
 */
import { logicalLines } from "./classes";

const SINGLE_NAME = [
  /\bHB_FUNC(?:_TRANSLATE)?\s*\(\s*(\w+)/,
  /^\s*#\s*(?:x?translate|x?command|y?translate|y?command)\s+(\w+)\s*\(/i,
  /^\s*#\s*define\s+(\w+)\(/i,
  /^\s*(?:(?:init|exit)\s+)?(?:func(?:t(?:i(?:o(?:n)?)?)?)?|proc(?:e(?:d(?:u(?:r(?:e)?)?)?)?)?)\s+(\w+)/i,
  /^\s*(?:static\s+)?dll(?:32)?\s+(?:static\s+)?(?:function|procedure)\s+(\w+)/i,
  /^\s*(?:add|override)\s+method\s+(\w+)/i,
  /^\s*extend\s+class\s+\w+\s+with\s+(?:(?:method|data|message)\s+)?(\w+)/i,
  /^\s*(?:create\s+)?class\s+(?!method\b|data\b|var\b)(\w+)/i,
];

const NAME_LIST = /^\s*(?:request|external|dynamic|announce)\s+(\w+(?:\s*,\s*\w+)*)/i;

/** Names (lower case) declared by one logical line without comments. */
export function declaredInLine(line: string): string[] {
  const list = NAME_LIST.exec(line);
  if (list) return list[1].split(",").map((n) => n.trim().toLowerCase());
  for (const re of SINGLE_NAME) {
    const m = re.exec(line);
    if (m) return [m[1].toLowerCase()];
  }
  return [];
}

/** Names declared by a whole source. */
export function declaredNames(text: string): string[] {
  return logicalLines(text).flatMap((l) => declaredInLine(l.text));
}
