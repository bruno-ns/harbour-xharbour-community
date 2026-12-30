import { EventEmitter } from "events";

/** The parts of `vscode` the HBMK2 task uses. */
jest.mock(
  "vscode",
  () => ({
    EventEmitter: class {
      event = () => ({ dispose: () => { } });
    },
    Task: class {
      problemMatchers: string[] = [];
      execution: unknown;
      constructor(public definition: unknown, _scope: unknown, public name: string) { }
    },
    CustomExecution: class {
      constructor(public callback: () => Promise<unknown>) { }
    },
    TaskScope: { Workspace: 1 },
    Uri: { parse: (s: string) => ({ scheme: "file", fsPath: s }) },
    window: {},
    workspace: {
      getConfiguration: () => ({ get: (_key: string, fallback: unknown) => fallback }),
    },
  }),
  { virtual: true },
);
jest.mock("../src/messageBundle", () => ({ localize: (key: string) => key }));

interface Child extends EventEmitter {
  command: string;
  env: NodeJS.ProcessEnv;
  stdout: EventEmitter;
  stderr: EventEmitter;
  kill: () => void;
}
const children: Child[] = [];
jest.mock("child_process", () => ({
  spawn: (command: string, _args: string[], options: { env: NodeJS.ProcessEnv }) => {
    const child = Object.assign(new EventEmitter(), {
      command,
      env: options.env,
      stdout: new EventEmitter(),
      stderr: new EventEmitter(),
      kill: () => { },
    });
    children.push(child);
    return child;
  },
}));

import * as vscode from "vscode";
import { HBMK2Task } from "../src/taskProvider";

interface Terminal {
  onDidWrite(fn: (data: string) => void): void;
  onDidClose(fn: (code: number | void) => void): void;
  open(): void;
}

/** A task of tasks.json, run up to the point VS Code asks for its terminal. */
async function terminalOf(definition: Record<string, unknown>): Promise<{
  terminal: Terminal;
  closed: Array<number | void>;
  open: () => void;
}> {
  const provider = new HBMK2Task();
  const task = provider.resolveTask({
    definition: { type: "HBMK2", ...definition },
    problemMatchers: [],
  } as unknown as vscode.Task);
  const execution = task.execution as unknown as { callback: () => Promise<Terminal> };
  const terminal = await execution.callback();
  const closed: Array<number | void> = [];
  return {
    terminal,
    closed,
    open: () => {
      terminal.onDidWrite(() => { });
      terminal.onDidClose((code) => closed.push(code));
      terminal.open();
    },
  };
}

const builds = () => children.filter((c) => c.command.endsWith("hbmk2"));
const setups = () => children.filter((c) => !c.command.endsWith("hbmk2"));
/** the setup script ended having printed these variables */
function finishSetup(child: Child, output: string): void {
  child.stdout.emit("data", output);
  child.emit("close", 0);
}

describe("terminal of the HBMK2 task", () => {
  beforeEach(() => (children.length = 0));

  it("waits to be opened when the setup script ends first", async () => {
    const run = await terminalOf({ input: "/p/early.prg", setupBatch: "/p/setup.sh" });
    finishSetup(setups()[0], "A=1\n");
    expect(builds()).toHaveLength(0);

    run.open();
    expect(builds()).toHaveLength(1);
    expect(run.closed).toEqual([]);

    builds()[0].emit("close", 3);
    expect(run.closed).toEqual([3]);
  });

  it("builds when the setup script ends after it was opened", async () => {
    const run = await terminalOf({ input: "/p/late.prg", setupBatch: "/p/setup.sh" });
    run.open();
    expect(builds()).toHaveLength(0);
    finishSetup(setups()[0], "A=1\n");
    expect(builds()).toHaveLength(1);
  });

  it("is not shared by tasks of one file with different environments", async () => {
    const first = await terminalOf({ input: "/p/two.prg", options: { env: { TARGET: "a" } } });
    first.open();
    builds()[0].emit("close", 0);
    const second = await terminalOf({ input: "/p/two.prg", options: { env: { TARGET: "b" } } });
    second.open();

    expect(second.terminal).not.toBe(first.terminal);
    expect(builds().map((c) => c.env.TARGET)).toEqual(["a", "b"]);
  });
});
