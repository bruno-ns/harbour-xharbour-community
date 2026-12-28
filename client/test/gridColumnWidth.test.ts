import * as fs from "fs";
import * as path from "path";

/** Loads the script of the webview with a fake `window`. */
function sameWidth(): (widths: number[], n: number, width: number) => number[] {
  const window: any = {};
  const script = fs.readFileSync(path.join(__dirname, "..", "designer", "columns.js"), "utf8");
  new Function("window", script)(window);
  return window.createGridColumns.sameWidth;
}

describe("width of a column while it is resized", () => {
  it("finds the other columns with the same width", () => {
    expect(sameWidth()([60, 100, 60, 80], 1, 60)).toEqual([0, 2]);
  });

  it("does not compare the column with itself", () => {
    expect(sameWidth()([60, 100], 0, 60)).toEqual([]);
  });
});
