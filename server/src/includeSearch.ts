// Where the files of `#include` are looked for: the workspace folders and
// `harbour.extraIncludePaths`, the same setting the compiler receives.

import * as path from "path";

type PathApi = typeof path.posix;

const WORKSPACE_FOLDER_VARIABLE = /\$\{workspaceFolder\}/g;

/** The workspace folder that holds `documentDir`, or else the first one. */
function folderOf(
  documentDir: string | undefined,
  roots: string[],
  pathApi: PathApi,
): string | undefined {
  const holder = roots.find((root) => {
    if (documentDir === undefined) return false;
    const relative = pathApi.relative(root, documentDir);
    return !relative.startsWith("..") && !pathApi.isAbsolute(relative);
  });
  return holder ?? roots[0];
}

/**
 * The folders to search, in order and without repetitions: the workspace
 * folders, the include folders and the folder of the document. A relative
 * include folder is taken from the folder of the document and from each
 * workspace folder, and `${workspaceFolder}` is expanded. The case of the
 * paths is kept: lowering it loses the folder on case sensitive file systems.
 */
export function includeFolders(
  documentDir: string | undefined,
  includeDirs: readonly string[],
  roots: string[],
  pathApi: PathApi = path,
): string[] {
  const folders = new Set<string>(roots);
  const workspaceFolder = folderOf(documentDir, roots, pathApi);
  const bases = documentDir === undefined ? roots : [documentDir, ...roots];
  for (const setting of includeDirs) {
    const dir =
      workspaceFolder === undefined
        ? setting
        : setting.replace(WORKSPACE_FOLDER_VARIABLE, () => workspaceFolder);
    if (pathApi.isAbsolute(dir)) folders.add(pathApi.normalize(dir));
    else for (const base of bases) folders.add(pathApi.join(base, dir));
  }
  if (documentDir !== undefined) folders.add(documentDir);
  return [...folders];
}
