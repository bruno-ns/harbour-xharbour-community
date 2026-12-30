import * as path from "path";
import { includeFolders } from "../src/includeSearch";

const posix = (documentDir: string | undefined, dirs: string[]): string[] =>
  includeFolders(documentDir, dirs, ["/Work/App"], path.posix);

describe("includeFolders", () => {
  it("keeps the case of the folder of the document", () => {
    expect(posix("/Work/App/Src", ["../Inc"])).toContain("/Work/App/Inc");
  });

  it("takes a relative folder from the workspace folder too", () => {
    expect(posix("/Work/App/Src", ["Inc"])).toEqual(
      expect.arrayContaining(["/Work/App/Src/Inc", "/Work/App/Inc"]),
    );
  });

  it("expands ${workspaceFolder}", () => {
    expect(posix("/Work/App/Src", ["${workspaceFolder}/Inc"])).toContain(
      "/Work/App/Inc",
    );
  });

  it("expands it with the folder that holds the document", () => {
    const found = includeFolders(
      "/Work/Lib/Src",
      ["${workspaceFolder}/Inc"],
      ["/Work/App", "/Work/Lib"],
      path.posix,
    );
    expect(found).toContain("/Work/Lib/Inc");
    expect(found).not.toContain("/Work/App/Inc");
  });

  it("lists each folder once", () => {
    const found = posix("/Work/App", [".", "/Work/App"]);
    expect(found).toEqual(["/Work/App"]);
  });

  it("works for a document that is not a file", () => {
    expect(posix(undefined, ["Inc"])).toEqual(["/Work/App", "/Work/App/Inc"]);
  });
});
