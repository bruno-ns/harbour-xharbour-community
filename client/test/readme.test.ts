import * as fs from "fs";
import * as path from "path";

const root = path.resolve(__dirname, "../..");
const readme = fs.readFileSync(path.join(root, "client/README.md"), "utf8");

// The Marketplace shows this README with absolute addresses of files of the
// repository: a renamed or removed file is a broken picture that no build notices.
describe("README media", () => {
  const files = [
    ...readme.matchAll(/(?:\/main\/|\/blob\/main\/)(docs\/public\/motion\/[\w.-]+)/g),
  ].map((m) => m[1]);

  it("shows an animation for each feature, and no video", () => {
    const sections = readme.split(/^## /m)[1].split(/^### /m).slice(1);
    expect(sections.length).toBeGreaterThan(0);
    for (const section of sections) expect(section).toMatch(/motion\/[\w-]+\.en\.gif/);
    expect(files.filter((f) => !f.endsWith(".en.gif"))).toEqual([]);
  });

  it("points only to files that exist", () => {
    expect(files.filter((f) => !fs.existsSync(path.join(root, f)))).toEqual([]);
  });
});
