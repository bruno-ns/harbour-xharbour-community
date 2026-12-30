import { Provider } from "../src/provider";
import { resolveScope, collectLocations } from "../src/rename";

// Names that every plain JavaScript object already has as a property. They are
// ordinary Harbour identifiers (CONSTRUCTOR is even a clause of METHOD).
const NAMES = ["constructor", "__proto__"];

function parse(uri: string, source: string): Provider {
  const p = new Provider(false);
  p.parseString(source, uri);
  return p;
}

describe.each(NAMES)("a symbol named %s", (name) => {
  const main = parse(
    "file:///a.prg",
    `PROCEDURE Main()\n   LOCAL ${name} := 1\n   ? ${name}, ${name}->${name}\nRETURN\n`,
  );
  const other = parse("file:///b.prg", "PROCEDURE Other()\nRETURN\n");

  it("has its occurrences recorded", () => {
    expect(main.references[name].length).toBeGreaterThanOrEqual(2);
  });

  it("is found in a workspace where other files do not use it", () => {
    const scope = resolveScope(main, name, " ", ",", 2);
    const found = collectLocations(
      { "file:///b.prg": other },
      "file:///a.prg",
      main,
      scope,
    );
    expect(found.length).toBeGreaterThanOrEqual(2);
  });

  it("can be the alias and the field of a work area", () => {
    expect(main.databases[name].fields[name]).toBe(name);
  });
});
