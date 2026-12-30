import { ChildProcess, execSync, spawn } from "child_process";
import * as fs from "fs";
import * as net from "net";
import * as os from "os";
import * as path from "path";

/**
 * A program built with test/dbg_lib.prg while no editor is listening: it must
 * not slow down, and it must still connect to one that shows up later (the
 * "attach" request). Needs a toolchain, see dbgLibStack.test.ts.
 */
const HBMK2 = process.env.HB_DBG_TEST_HBMK2;
const BUILD = process.env.HB_DBG_TEST_BUILD;
const describeHarbour = HBMK2 || BUILD ? describe : describe.skip;

const DBG_LIB = path.resolve(__dirname, "..", "..", "test", "dbg_lib.prg");
const FIXTURES = path.join(__dirname, "fixtures", "dbglib");

/** A port that was free a moment ago: nothing listens on it. */
function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

const exited = (child: ChildProcess): Promise<void> =>
  new Promise((resolve) => child.once("exit", () => resolve()));

describeHarbour("dbg_lib with no editor listening", () => {
  let workDir: string;
  let exe: string;
  let port: number;

  beforeAll(async () => {
    port = await freePort();
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), "hbdbg-"));
    exe = path.join(workDir, "noeditor.exe");
    const command = BUILD
      ? `"${BUILD}" "${exe}" ${port} noeditor.prg "${DBG_LIB}"`
      : `"${HBMK2}" noeditor.prg "${DBG_LIB}" -b -q -prgflag=-DDBG_PORT=${port} ` +
        `-workdir="${workDir}" -o"${exe}"`;
    execSync(command, { cwd: FIXTURES, timeout: 300_000, stdio: "pipe" });
  }, 320_000);

  afterAll(() => fs.rmSync(workDir, { recursive: true, force: true }));

  it("does not try to connect on every line", async () => {
    const start = Date.now();
    await exited(spawn(exe, [], { cwd: workDir, stdio: "ignore" }));
    // about 20,000 lines: one connection attempt per line takes over 20 s
    expect(Date.now() - start).toBeLessThan(10_000);
  }, 90_000);

  it("connects to an editor that starts listening later", async () => {
    const stop = path.join(workDir, "stop.txt");
    const child = spawn(exe, ["stop.txt"], { cwd: workDir, stdio: "ignore" });
    const server = net.createServer();
    try {
      // past the attempts made while the program starts
      await new Promise((resolve) => setTimeout(resolve, 4_000));
      const connected = new Promise<net.Socket>((resolve) =>
        server.once("connection", resolve),
      );
      await new Promise<void>((resolve) =>
        server.listen(port, "127.0.0.1", () => resolve()),
      );
      const start = Date.now();
      const socket = await connected;
      socket.on("error", () => { });
      expect(Date.now() - start).toBeLessThan(5_000);

      let received = "";
      socket.on("data", (data) => (received += data.toString()));
      const deadline = Date.now() + 10_000;
      while (!/\r\n.*\r\n/s.test(received) && Date.now() < deadline)
        await new Promise((resolve) => setTimeout(resolve, 50));
      socket.write("HELLO\r\nGO\r\n");
      fs.writeFileSync(stop, "");
      await exited(child);
    } finally {
      if (child.exitCode === null) child.kill();
      server.close();
    }
  }, 90_000);
});
