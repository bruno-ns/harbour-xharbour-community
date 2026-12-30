/**
 * The environment of the `HBMK2` task (`taskProvider.ts`): the variables of the
 * task definition and the ones left by its setup script.
 *
 * Kept free of the `vscode` module so it can be unit tested.
 */

interface PlatformSettings {
  setupBatch?: string;
  env?: Record<string, string>;
}

export interface TaskEnvDefinition {
  setupBatch?: string;
  options?: { env?: Record<string, string> };
  windows?: PlatformSettings;
  linux?: PlatformSettings;
  osx?: PlatformSettings;
}

/**
 * The setup script and the variables a task asks for on `platform`. The
 * section of the platform (`windows`, `linux`, `osx`) wins over the common one.
 */
export function platformSettings(
  def: TaskEnvDefinition,
  platform: NodeJS.Platform,
): { setupBatch?: string; env: Record<string, string> } {
  const specific =
    platform === "win32"
      ? def.windows
      : platform === "darwin"
        ? def.osx
        : def.linux;
  return {
    setupBatch: specific?.setupBatch || def.setupBatch,
    env: { ...def.options?.env, ...specific?.env },
  };
}

/**
 * The script that runs `batch` and then prints the environment it left, and the
 * command that runs that script. `batch` runs inside the same shell (`call`,
 * `.`): in another one its variables would be lost when it ends.
 */
export function setupScript(
  batch: string,
  platform: NodeJS.Platform,
): { fileName: string; content: string; command: string; args: string[] } {
  if (platform === "win32")
    // Node does not start a .bat by itself: cmd has to be asked to
    return {
      fileName: "setup.bat",
      content: `call "${batch}"\r\nset\r\n`,
      command: "cmd.exe",
      args: ["/d", "/c"],
    };
  return {
    fileName: "setup.sh",
    content: `. "${batch}"\nenv\n`,
    command: "sh",
    args: [],
  };
}

/**
 * Splits the output of the setup script into the variables it printed and the
 * other lines, which belong to the terminal. Names are case sensitive except on
 * Windows, where they are written in upper case so each appears once.
 */
export function parseSetupOutput(
  output: string,
  platform: NodeJS.Platform,
): { env: Record<string, string>; messages: string[] } {
  const env: Record<string, string> = {};
  const messages: string[] = [];
  for (const line of output.split(/\r?\n/)) {
    const variable = line.match(/^([^=]+)=(.*)$/);
    if (variable) {
      const name =
        platform === "win32" ? variable[1].toUpperCase() : variable[1];
      env[name] = variable[2];
    } else if (line.length > 0) messages.push(line);
  }
  return { env, messages };
}
