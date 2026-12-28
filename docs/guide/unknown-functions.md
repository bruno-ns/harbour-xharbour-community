# Functions and methods that do not exist

## Why

The compiler checks one file at a time, so a mistyped function name is found only when the program is linked, and a mistyped method only when that line runs. This check shows both **while you type**.

## What is reported

| Message | When |
| :------ | :--- |
| *Function 'x' was not found.* | The function is not in this file, is not a public routine of another file and is not a known function |
| *Method 'x' was not found in class 'TFoo'.* | Neither the class of the object nor its parents have the method |

```harbour
FUNCTION Main()
   LOCAL oCustomer := TCustomer():New()

   Validate()            // found
   Validte()             // reported
   oCustomer:Save()      // found
   oCustomer:Sav()       // reported
RETURN NIL

STATIC FUNCTION Validate()
RETURN .T.

CLASS TCustomer
   METHOD New() CONSTRUCTOR
   METHOD Save()
ENDCLASS
```

## Where the extension looks

A function is found when it is:

1. a routine or class of the same file (public or `STATIC`);
2. a public routine or class of another file of the open folder, down to `harbour.workspaceDepth` levels of subfolders;
3. in the sources of `harbour.libraryPaths` (`.prg`, `.ch` and C sources with `HB_FUNC`);
4. declared by an include or by the file itself: `#xtranslate`, `#define`, words of `#command` rules, `REQUEST`, `EXTERNAL`, DLL functions;
5. a function of Harbour, xHarbour or their contribs;
6. listed in `harbour.diagnostics.knownFunctions`.

A `STATIC` routine of **another** file is reported, because it cannot be called from here.

To avoid false alarms, a method is checked only when the class of the object is known (`o := TCustomer():New()`, `::`, `DEFINE DIALOG oDlg`) and so are all its parents. Classes with declarations the extension does not know, such as `ERROR HANDLER`, are not checked. `@Foo()`, macros (`&name()`) and `DO Foo` are not checked either.

## Set it up

The check is on by default. `harbour.diagnostics.unknownFunctions` accepts `off`, `hint` (light underline, not in the Problems panel), `information` (default) and `warning`.

```json
{
  "harbour.diagnostics.unknownFunctions": "information",
  "harbour.diagnostics.knownFunctions": ["Imp*", "SendReceipt"],
  "harbour.libraryPaths": ["C:\\fwh\\source"],
  "harbour.workspaceDepth": 3
}
```

For a function of a compiled library, click the light bulb (<kbd>Ctrl</kbd>+<kbd>.</kbd>) and choose **Add 'x' to the known functions**: the name is saved in the settings of the workspace.

## Questions

| Question | Answer |
| :------- | :----- |
| A function of my project is reported | It is probably in a subfolder: set `harbour.workspaceDepth` above 0. |
| FiveWin functions such as `MsgInfo` are reported | Add the folder of the FiveWin sources to `harbour.libraryPaths`. |
| A function of a `.lib` or DLL is reported | Add its name, or a pattern, to `harbour.diagnostics.knownFunctions`. |
