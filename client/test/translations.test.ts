import * as fs from "fs";
import * as path from "path";

/** The texts of one language, as VS Code and `localize()` read them. */
function bundle(suffix: string): Record<string, string> {
  const file = path.resolve(__dirname, "..", `package.nls${suffix}.json`);
  return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>;
}

describe.each(["pt-br", "es", "it"])("texts in %s", (language) => {
  const english = Object.keys(bundle("")).sort();

  it("has the same keys as the English file", () => {
    expect(Object.keys(bundle(`.${language}`)).sort()).toEqual(english);
  });
});
