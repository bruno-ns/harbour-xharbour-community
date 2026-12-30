import { execFileSync, execSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

/**
 * test/dbg_lib.prg wraps the error block of the application. It does so only
 * with Harbour, and with or without an editor to talk to, so the program is run
 * on its own. Needs HB_DBG_TEST_HBMK2, see dbgLibStack.test.ts.
 */
const HBMK2 = process.env.HB_DBG_TEST_HBMK2;
const describeHarbour = HBMK2 ? describe : describe.skip;

const DBG_LIB = path.resolve(__dirname, "..", "..", "test", "dbg_lib.prg");
const FIXTURES = path.join(__dirname, "fixtures", "dbglib");

describeHarbour("error blocks of an application built with dbg_lib", () => {
  let workDir: string;

  beforeAll(() => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), "hbdbg-"));
  });

  afterAll(() => fs.rmSync(workDir, { recursive: true, force: true }));

  it("can call the block they replaced", () => {
    const exe = path.join(workDir, "errorblock.exe");
    // a port nothing listens on
    execSync(
      `"${HBMK2}" errorblock.prg "${DBG_LIB}" -b -q -prgflag=-DDBG_PORT=1 ` +
        `-workdir="${workDir}" -o"${exe}"`,
      { cwd: FIXTURES, timeout: 300_000 },
    );
    execFileSync(exe, [], { cwd: workDir, timeout: 30_000, stdio: "ignore" });

    // the second error goes through the chaining block, then the breaking one
    expect(fs.readFileSync(path.join(workDir, "seen.txt"), "utf8")).toBe(
      "break recovered chain break recovered ",
    );
  }, 320_000);
});
