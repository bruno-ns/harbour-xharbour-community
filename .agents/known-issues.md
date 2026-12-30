# Known issues

Problems found and not fixed yet. Remove an item when it is fixed (and say so in the CHANGELOG);
add one when you find a problem you will not fix now.

## Debugger

- **Cost per line while connected** (about 10 to 20 µs, measured with xHarbour): every line reads the
  socket and tests the breakpoints. Skipping both while no breakpoint is set made it about 1.8 times
  faster, and nothing once there is one, so it was not done. With multithreaded Harbour programs
  every thread pays it.
- Thread ids shown by the debugger are the order of connection, not `hb_threadID()`.

## Screen designer

- **Required clauses of a `REDEFINE` rule are not properties.** In `chLibrary.ts`
  (`parseRedefineRule`), clauses outside `[ ]` (`REDEFINE DBGET [<oGet>] DATASET <oDs> FIELD
  <cField> ID <nId> OF <oDlg>`) are written into the `REDEFINE` template with the name of their
  marker, so the generated `.prg` gets `DATASET oDs FIELD cField` literally, and the properties panel
  does not offer them. The documentation (`docs/guide/screen-designer/libraries.md`, "What is read
  from the .ch") says they become required properties (`*`). Rules whose clauses are all optional
  work.
- **Options of a radio** are treated as separate controls in the tab order (the second option shows
  as `Button`).
- `harbour.designer.newName` (the prompt of *New screen*) is not translated in
  `package.nls.es.json` and `package.nls.it.json`.

## Documentation

- `docs/guide/completion.md` does not say that classes in subfolders need
  `harbour.workspaceDepth` above 0 (it is only in `navigation.md`).
- `docs/guide/screen-designer/libraries.md` has no translations yet.
- Missing images: the debugger stopped on a breakpoint with its variables (needs a program built
  with `dbg_lib.prg` and `hbmk2`), and problems marked in the drawing of the designer.
