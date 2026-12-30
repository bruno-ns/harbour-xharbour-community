import * as cp from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { parseSetupOutput, platformSettings, setupScript } from "../src/taskEnv";

describe("platformSettings", () => {
  const def = {
    setupBatch: "common.sh",
    options: { env: { A: "common", B: "common" } },
    linux: { env: { B: "linux" } },
    windows: { setupBatch: "msvc.bat", env: { B: "windows" } },
  };

  it("adds the variables of the platform to the common ones", () => {
    expect(platformSettings(def, "linux")).toEqual({
      setupBatch: "common.sh",
      env: { A: "common", B: "linux" },
    });
  });

  it("prefers the setup script of the platform", () => {
    expect(platformSettings(def, "win32")).toEqual({
      setupBatch: "msvc.bat",
      env: { A: "common", B: "windows" },
    });
  });

  it("works for a task with no platform section", () => {
    expect(platformSettings({}, "darwin")).toEqual({
      setupBatch: undefined,
      env: {},
    });
  });
});

describe("parseSetupOutput", () => {
  it("keeps the case of the names outside Windows", () => {
    expect(parseSetupOutput("hb_root=/opt\nready\n", "linux")).toEqual({
      env: { hb_root: "/opt" },
      messages: ["ready"],
    });
  });

  it("writes the names in upper case on Windows", () => {
    expect(parseSetupOutput("Path=C:\\x\r\n", "win32").env).toEqual({
      PATH: "C:\\x",
    });
  });
});

const posix = process.platform === "win32" ? describe.skip : describe;

posix("setupScript", () => {
  it("leaves the variables of the setup script in the output", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hbtask-"));
    try {
      const batch = path.join(dir, "my env.sh");
      fs.writeFileSync(batch, "export Hb_Value=42\n");
      const script = setupScript(batch, process.platform);
      const file = path.join(dir, script.fileName);
      fs.writeFileSync(file, script.content);
      const output = cp.execFileSync(script.command, [...script.args, file]);
      expect(
        parseSetupOutput(output.toString(), process.platform).env.Hb_Value,
      ).toBe("42");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
