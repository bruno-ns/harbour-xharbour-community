import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import * as cp from "child_process";
import * as os from "os";
import { localize } from "./messageBundle";
import { getAllWorkspaceFiles } from "./utils";
import { resolveSettingPath } from "./validationPaths";
import {
  parseSetupOutput,
  platformSettings,
  setupScript,
  TaskEnvDefinition,
} from "./taskEnv";

function resolvePredefinedVariables(v: string): string {
  function replace(what: string, solved: string): void {
    if (v.indexOf(what) >= 0) {
      do {
        v = v.replace(what, solved);
      } while (v.indexOf(what) >= 0);
    }
  }
  let textDocument: vscode.TextDocument | undefined;
  let parsed: path.ParsedPath | undefined;
  if (
    vscode &&
    vscode.window &&
    vscode.window.activeTextEditor &&
    vscode.window.activeTextEditor.document
  ) {
    textDocument = vscode.window.activeTextEditor.document;
    parsed = path.parse(textDocument.uri.fsPath);
  }
  let workspace0: vscode.WorkspaceFolder | undefined;
  let relativeParsed: path.ParsedPath | undefined;
  let relativePath: string | undefined;
  if (textDocument) {
    workspace0 = vscode.workspace.getWorkspaceFolder(textDocument.uri);
  }
  if (workspace0 && textDocument) {
    relativePath = path.relative(
      workspace0.uri.fsPath,
      textDocument.uri.fsPath,
    );
    relativeParsed = path.parse(relativePath);
  } else if (vscode.workspace.workspaceFolders) {
    workspace0 = vscode.workspace.workspaceFolders[0];
  }
  if (workspace0) {
    replace("${workspaceFolder}", workspace0.uri.fsPath);
    replace("${workspaceFolderBasename}", workspace0.name);
  }
  replace("${file}", textDocument ? textDocument.uri.fsPath : "");
  replace("${relativeFile}", relativePath ? relativePath : "");
  replace("${relativeFileDirname}", relativeParsed ? relativeParsed.dir : "");
  replace("${fileBasename}", parsed ? parsed.base : "");
  replace("${fileBasenameNoExtension}", parsed ? parsed.name : "");
  replace("${fileDirname}", parsed ? path.basename(parsed.dir) : "");
  replace("${fileExtname}", parsed ? parsed.ext : "");
  return v;
}

class HRBTask implements vscode.TaskProvider {
  GetArgs(fileName: string): string[] {
    const section = vscode.workspace.getConfiguration("harbour");
    const warningLevel = section.get<number>("warningLevel", 1);
    const args: string[] = ["-w" + warningLevel, fileName];
    const workspaceFolder =
      vscode.workspace.getWorkspaceFolder(vscode.Uri.file(fileName))?.uri
        .fsPath ?? path.dirname(fileName);
    const extraIncludePaths = section.get<string[]>("extraIncludePaths", []);
    for (let i = 0; i < extraIncludePaths.length; i++) {
      // the same base as the validation: relative to the workspace folder
      const pathVal = resolvePredefinedVariables(extraIncludePaths[i]);
      args.push("-I" + resolveSettingPath(pathVal, workspaceFolder));
    }
    const extraOptions = section.get<string>("extraOptions", "");
    return args.concat(extraOptions.split(" ").filter((el) => el.length !== 0));
  }

  provideTasks(
    _token: vscode.CancellationToken,
  ): vscode.ProviderResult<vscode.Task[]> {
    let textDocument: vscode.TextDocument | undefined;
    if (
      vscode &&
      vscode.window &&
      vscode.window.activeTextEditor &&
      vscode.window.activeTextEditor.document
    )
      textDocument = vscode.window.activeTextEditor.document;
    const retValue: vscode.Task[] = [];
    if (textDocument && textDocument.languageId === "harbour") {
      const section = vscode.workspace.getConfiguration("harbour");
      const compilerExecutable = section.get<string>(
        "compilerExecutable",
        "harbour",
      );
      const args = this.GetArgs(textDocument.fileName);
      const file_cwd = path.dirname(textDocument.fileName);
      retValue.push(
        new vscode.Task(
          { type: "Harbour", input: "${file}", output: "portable" },
          vscode.TaskScope.Workspace,
          localize("harbour.task.portableName"),
          "Harbour",
          new vscode.ShellExecution(compilerExecutable, args.concat(["-gh"]), {
            cwd: file_cwd,
          }),
          "$harbour",
        ),
      );
      retValue.push(
        new vscode.Task(
          {
            type: "Harbour",
            input: "${file}",
            output: "C code",
            "c-type": "compact",
          },
          vscode.TaskScope.Workspace,
          localize("harbour.task.cCodeName"),
          "Harbour",
          new vscode.ShellExecution(compilerExecutable, args.concat(["-gc0"]), {
            cwd: file_cwd,
          }),
          "$harbour",
        ),
      );
    }
    return retValue;
  }

  resolveTask(
    task: vscode.Task,
    _token: vscode.CancellationToken,
  ): vscode.Task | undefined {
    const definition = task.definition as unknown as {
      input: string;
      output?: string;
      "c-type"?: string;
    };
    const input = resolvePredefinedVariables(definition.input);
    const ext = path.extname(input);
    if (ext !== ".prg") return undefined;
    const retTask = new vscode.Task(
      task.definition,
      vscode.TaskScope.Workspace,
      "build " + input,
      "Harbour",
    );

    let args = this.GetArgs(input);
    if (definition.output === "C code") {
      if (definition["c-type"]) {
        const id = ["compact", "normal", "verbose", "real C Code"].indexOf(
          definition["c-type"],
        );
        if (id >= 0) {
          args = args.concat(["-gc" + id]);
        } else args = args.concat(["-gc"]);
      } else args = args.concat(["-gc"]);
    } else args = args.concat(["-gh"]);
    const activeDoc = vscode.window.activeTextEditor?.document;
    if (!activeDoc) return undefined;
    const file_cwd = path.dirname(activeDoc.fileName);
    const section = vscode.workspace.getConfiguration("harbour");
    const compilerExecutable = section.get<string>(
      "compilerExecutable",
      "harbour",
    );
    retTask.execution = new vscode.ShellExecution(
      compilerExecutable,
      args.concat(["-gc"]),
      { cwd: file_cwd },
    );
    if (
      !Array.isArray(task.problemMatchers) ||
      task.problemMatchers.length === 0
    )
      retTask.problemMatchers = ["$harbour"];
    else retTask.problemMatchers = task.problemMatchers;
    return retTask;
  }
}

const myTerminals: Record<string, HBMK2Terminal | undefined> = {};

function getTerminalFn(task: vscode.Task): () => HBMK2Terminal {
  // A terminal keeps the environment it was created with, and tasks of one file
  // have the same name: only tasks asking for the same environment share it.
  const settings = platformSettings(
    task.definition as unknown as TaskDefinitionLike,
    process.platform,
  );
  const key = JSON.stringify([task.name, settings]);
  return () => {
    const terminal =
      myTerminals[key] ?? (myTerminals[key] = new HBMK2Terminal(task, key));
    terminal.append(task);
    return terminal;
  };
}

function ToAbsolute(fileName: string): string | undefined {
  if (path.isAbsolute(fileName)) return fileName;
  const folders = vscode.workspace.workspaceFolders;
  if (!folders) return undefined;
  for (let i = 0; i < folders.length; i++) {
    const thisDir = folders[i];
    const uri = vscode.Uri.parse(thisDir.uri.toString());
    if (uri.scheme !== "file") continue;
    const p = path.join(uri.fsPath, fileName);
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

interface TaskDefinitionLike extends TaskEnvDefinition {
  debugSymbols?: boolean;
  output?: string;
  extraArgs?: string[];
  platform?: string;
  compiler?: string;
  input: string;
}

class HBMK2Terminal implements vscode.Pseudoterminal {
  key: string;
  opened: boolean;
  write: (data: string) => void;
  closeEvt: (exitCode?: number) => void;
  tasks: vscode.Task[];
  settingUp: boolean;
  env: NodeJS.ProcessEnv;
  batch?: string;
  unableToStart?: boolean;
  p?: cp.ChildProcessWithoutNullStreams;

  private writeEmitter = new vscode.EventEmitter<string>();
  private closeEmitter = new vscode.EventEmitter<number | void>();

  constructor(task: vscode.Task, key: string) {
    this.key = key;
    this.opened = false;
    this.write = () => {};
    this.closeEvt = () => {};
    this.tasks = [];
    this.settingUp = false;
    const def = task.definition as unknown as TaskDefinitionLike;
    const settings = platformSettings(def, process.platform);
    this.env = { ...process.env, ...settings.env };
    this.batch = settings.setupBatch;
    if (this.batch) this.runSetup(this.batch);
  }

  /** Runs the setup script and starts the tasks with the variables it left. */
  private runSetup(batch: string): void {
    const absolute = ToAbsolute(batch);
    if (!absolute) {
      this.unableToStart = true;
      return;
    }
    this.settingUp = true;
    const script = setupScript(absolute, process.platform);
    // the folder of the extension host may be read only
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harbour-setup-"));
    const file = path.join(dir, script.fileName);
    fs.writeFileSync(file, script.content);
    let output = "";
    const setup = cp.spawn(script.command, [...script.args, file], {
      env: this.env,
    });
    setup.stdout.on("data", (data: Buffer | string) => {
      output += data.toString();
    });
    setup.stderr.on("data", (data: Buffer | string) =>
      this.write(data.toString()),
    );
    setup.on("error", () => {
      this.unableToStart = true;
    });
    // "close", not "exit": only then has all the output been read
    setup.on("close", () => {
      fs.rm(dir, { recursive: true, force: true }, () => {});
      const { env, messages } = parseSetupOutput(output, process.platform);
      for (const message of messages) this.write(message + "\r\n");
      this.env = env;
      this.settingUp = false;
      // before open() nothing hears the terminal, and open() starts the task:
      // starting here too would close it while hbmk2 is still running
      if (this.opened) this.start();
    });
  }

  onDidWrite(fn: (data: string) => void): vscode.Disposable {
    this.write = fn;
    return this.writeEmitter.event(fn);
  }
  onDidClose(fn: (exitCode: number | void) => void): vscode.Disposable {
    this.closeEvt = (code?: number) => fn(code as number | void);
    return this.closeEmitter.event(fn);
  }
  open(): void {
    this.opened = true;
    this.start();
  }
  append(t: vscode.Task): void {
    this.tasks.push(t);
  }
  close(): void {
    if (this.p) this.p.kill();
    myTerminals[this.key] = undefined;
  }
  start(): void {
    if (this.unableToStart) {
      this.write(localize("harbour.task.HBMK2.errorBatch") + ".\r\n");
      this.closeEvt();
      return;
    }
    if (this.settingUp) {
      this.write(localize("harbour.task.HBMK2.setup") + "\r\n");
      return;
    }
    if (this.tasks.length === 0) {
      this.closeEvt(0);
      return;
    }
    const task = this.tasks.splice(0, 1)[0];
    const def = task.definition as unknown as TaskDefinitionLike;
    const inputFile =
      ToAbsolute(resolvePredefinedVariables(def.input)) || def.input;
    const section = vscode.workspace.getConfiguration("harbour");
    const warningLevel = section.get<number>("warningLevel", 1);
    const compilerExecutable = section.get<string>(
      "compilerExecutable",
      "harbour",
    );

    const args: string[] = [inputFile, "-w" + warningLevel];
    if (def.debugSymbols) {
      args.push("-b");
      args.push(
        path.resolve(__dirname, path.join("..", "extra", "dbg_lib.prg")),
      );
    }
    if (def.output) args.push("-o" + def.output);
    if (Array.isArray(def.extraArgs)) args.push(...def.extraArgs);
    if (def.platform) args.push("-plat=" + def.platform);
    if (def.compiler) args.push("-comp=" + def.compiler);
    const file_cwd = path.dirname(inputFile);
    const hbmk2Path = path.join(path.dirname(compilerExecutable), "hbmk2");
    this.write(localize("harbour.task.HBMK2.start") + "\r\n");
    this.p = cp.spawn(hbmk2Path, args, { cwd: file_cwd, env: this.env });
    const tc = this;
    this.p.stderr.on("data", (data: Buffer | string) =>
      tc.write(data.toString()),
    );
    this.p.stdout.on("data", (data: Buffer | string) =>
      tc.write(data.toString()),
    );
    this.p.on("close", (r) => {
      tc.p = undefined;
      tc.closeEvt(r ?? undefined);
    });
    this.p.on("error", () => {
      tc.p = undefined;
      tc.closeEvt(-1);
    });
  }
}

export class HBMK2Task implements vscode.TaskProvider {
  getValidTask(
    name: string,
    input: string,
    definition: vscode.TaskDefinition,
    problemMatches?: unknown[],
  ): vscode.Task {
    const retTask = new vscode.Task(
      { type: "HBMK2", input: input },
      vscode.TaskScope.Workspace,
      name,
      "HBMK2",
    );
    retTask.definition = definition;
    retTask.execution = new vscode.CustomExecution(async () =>
      getTerminalFn(retTask)(),
    );
    if (!Array.isArray(problemMatches) || problemMatches.length === 0)
      retTask.problemMatchers = ["$harbour", "$msCompile"];
    return retTask;
  }

  provideTasks(
    token: vscode.CancellationToken,
  ): vscode.ProviderResult<vscode.Task[]> {
    if (
      !vscode.workspace.workspaceFolders ||
      vscode.workspace.workspaceFolders.length === 0
    )
      return [];
    return new Promise<vscode.Task[]>((resolve, reject) => {
      const retValue: vscode.Task[] = [];
      let textDocument: vscode.TextDocument | undefined;
      if (
        vscode &&
        vscode.window &&
        vscode.window.activeTextEditor &&
        vscode.window.activeTextEditor.document
      )
        textDocument = vscode.window.activeTextEditor.document;
      if (textDocument && textDocument.languageId === "harbour") {
        const task = new vscode.Task(
          { type: "HBMK2", input: "${file}" },
          vscode.TaskScope.Workspace,
          localize("harbour.task.HBMK2.provideName2"),
          "HBMK2",
        );
        task.execution = new vscode.CustomExecution(async () =>
          getTerminalFn(task)(),
        );
        task.problemMatchers = ["$harbour", "$msCompile"];
        const task2 = new vscode.Task(
          {
            type: "HBMK2",
            input: "${file}",
            debugSymbols: true,
            output: "${fileBasenameNoExtension}_dbg",
          },
          vscode.TaskScope.Workspace,
          localize("harbour.task.HBMK2.provideName3"),
          "HBMK2",
        );
        task2.execution = new vscode.CustomExecution(async () =>
          getTerminalFn(task2)(),
        );
        task2.problemMatchers = ["$harbour", "$msCompile"];
        retValue.push(task, task2);
      }
      getAllWorkspaceFiles(token).then((values) => {
        if (token.isCancellationRequested) {
          reject(token);
          return;
        }
        for (let j = 0; j < values.length; j++) {
          const ff = values[j];
          for (let i = 0; i < ff.length; ++i) {
            if (!ff[i].isFile()) continue;
            const ext = path.extname(ff[i].name).toLowerCase();
            if (ext === ".hbp") {
              const task = new vscode.Task(
                { type: "HBMK2", input: ff[i].name },
                vscode.TaskScope.Workspace,
                localize(
                  "harbour.task.HBMK2.provideName",
                  path.basename(ff[i].name),
                ),
                "HBMK2",
              );
              task.execution = new vscode.CustomExecution(async () =>
                getTerminalFn(task)(),
              );
              task.problemMatchers = ["$harbour", "$msCompile"];
              retValue.push(task);
            }
          }
        }
        resolve(retValue);
      });
    });
  }

  resolveTask(task: vscode.Task): vscode.Task {
    const def = task.definition as unknown as { input: string };
    const retTask = new vscode.Task(
      task.definition,
      vscode.TaskScope.Workspace,
      "build " + def.input,
      "HBMK2",
    );
    retTask.execution = new vscode.CustomExecution(async () =>
      getTerminalFn(retTask)(),
    );
    if (
      !Array.isArray(task.problemMatchers) ||
      task.problemMatchers.length === 0
    )
      retTask.problemMatchers = ["$harbour", "$msCompile"];
    else retTask.problemMatchers = task.problemMatchers;
    return retTask;
  }
}

export function activate(): void {
  vscode.tasks.registerTaskProvider("Harbour", new HRBTask());
  vscode.tasks.registerTaskProvider("HBMK2", new HBMK2Task());
}
