import { execSync, spawn } from "child_process";
import * as fs from "fs";
import * as net from "net";
import * as os from "os";
import * as path from "path";

/**
 * Multithreaded programs exist only with Harbour: each thread connects and
 * sends its hb_threadID(). Needs HB_DBG_TEST_HBMK2, see dbgLibStack.test.ts.
 */
const HBMK2 = process.env.HB_DBG_TEST_HBMK2;
const describeHarbour = HBMK2 ? describe : describe.skip;

const DBG_LIB = path.resolve(__dirname, "..", "..", "test", "dbg_lib.prg");
const FIXTURES = path.join(__dirname, "fixtures", "dbglib");

describeHarbour("dbg_lib in a multithreaded program", () => {
  let server: net.Server;
  let workDir: string;
  let exe: string;
  /** what each connection sent after the handshake */
  const threads: Array<{ lines: string }> = [];

  beforeAll(async () => {
    server = net.createServer((socket) => {
      let received = "";
      let greeted = false;
      const thread = { lines: "" };
      threads.push(thread);
      socket.on("error", () => { });
      socket.on("data", (data) => {
        received += data.toString();
        const parts = received.split("\r\n");
        if (!greeted && parts.length > 2) {
          greeted = true;
          received = parts.slice(2).join("\r\n");
          socket.write("HELLO\r\nGO\r\n");
        }
        if (greeted) thread.lines = received;
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const { port } = server.address() as net.AddressInfo;
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), "hbdbg-"));
    exe = path.join(workDir, "threads.exe");
    execSync(
      `"${HBMK2}" threads.prg "${DBG_LIB}" -b -mt -q -prgflag=-DDBG_PORT=${port} ` +
        `-workdir="${workDir}" -o"${exe}"`,
      { cwd: FIXTURES, timeout: 300_000, stdio: "pipe" },
    );
  }, 320_000);

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  it("sends the number of each thread", async () => {
    const child = spawn(exe, [], { cwd: workDir, stdio: "ignore" });
    const timer = setTimeout(() => child.kill(), 20_000);
    await new Promise<void>((resolve) => child.once("exit", () => resolve()));
    clearTimeout(timer);

    const numbers = threads.map((t) => /THREADID:(\d+)/.exec(t.lines)?.[1]);
    expect(numbers.sort()).toEqual(["1", "2"]);
  }, 60_000);
});
