# Columns of a browse

A browse (`XBROWSE`, or a browse of your library) has its columns drawn and edited in the designer. The designer writes the commands of the columns in the `.prg` and reads them back, so you do not write `oBrw:aCols[ 3 ]:nDataStrAlign := AL_RIGHT` by hand.

Below, the whole path: from the empty browse to the code. Each step of this page has its own animation.

## Adding columns

1. Drop a **Browse (XBROWSE)** on the screen and select it.
2. In the properties, under **Columns**, choose where the **Data** comes from (array, array of hashes, alias or query object) and type the **Source** (`aItems`, the alias, the query variable).
3. Click **Add column**, or **Import** to create them all at once from the SQL, JSON or list of names in the clipboard.
4. Generate the `.prg` with <kbd>Shift</kbd>+<kbd>F7</kbd>.

**Import** reads the names of a `SELECT` (also as written in a `.prg`, with `+ ;`), the keys of the first list of objects of a JSON sample, or names separated by commas. When the clipboard has none of these, it asks. A screen with a dataset in the tray also offers **From the dataset**.

![Adding a browse and its columns, then generating the code](/motion/browse-columns.en.gif)

## Editing them

- **In the drawing:** click a header to select the column, drag it to reorder, drag its right edge to change the width. While you drag, the width in pixels follows the mouse, and the other columns with the same width are named and outlined.
- **In the properties panel:** title, field, width, alignment, picture, editing, options of a combo box (one `value = text` per line), colors, font, images, footer total.
- **Edit columns...:** all the columns in one table.
- **ƒ:** creates an empty `STATIC FUNCTION` in the `.prg` for a validation or event and calls it.

![Resizing and moving columns, their properties, combo options and the table of columns](/motion/browse-columns-edit.en.gif)

## The code

Each browse chooses its **Code style**:

| Style | What is written |
| :--- | :--- |
| One command per column | `ADD COLUMN TO XBROWSE oBrw DATA ... HEADER 'Name' SIZE 120` |
| Lists and column lines | `FIELDS`, `HEADERS` and `FIELDSIZES` in the `REDEFINE`, then `oBrw:aCols[ n ]:...` |

## Changes written in the .prg

Saving the `.prg` brings the columns back to the screen. A line about a column that the designer does not know (`oCol:nDataLines := 2`) is kept with that column and written again. Only the code between `// designer:begin` and `// designer:end` is read: browses written by hand elsewhere are never changed.

![An editable column, a validation function, a title changed in the .prg and the two code styles](/motion/browse-columns-code.en.gif)

## When it does not work

- **`Undefined function` or duplicated `LOCAL` for the source:** the designer declares the array of the data. Uncheck **Declare the variable** when your code declares it.
- **The edited value is not stored:** with a query object the designer cannot know how to store it: fill in **After editing**.
- **The columns are not in the `.prg`:** generate again with <kbd>Shift</kbd>+<kbd>F7</kbd>; the browse needs at least one column.

## Columns in your own browse

A component of a [library](./libraries) has columns when it has a `grid`. `command` is the command of one column, and each property says how its value becomes code: `clause` (words of the command), `code` (a line after it) or `array` (an item of a list clause of the browse).

```json
{
  "name": "EXBROWSE",
  "grid": {
    "styles": ["arrays", "command"],
    "command": "ADD EXCOLUMN {col} TO {grid} {clauses}",
    "arrays": { "fields": { "clause": "FIELDS", "wrap": true } },
    "properties": [
      { "name": "FIELD", "kind": "text", "preview": "field", "clause": "FIELD {value}", "array": "fields" },
      { "name": "SIZE", "preview": "width", "clause": "SIZE {value}" },
      { "name": "HIDE", "kind": "flag", "preview": "hidden", "code": "{col}:lHide := .T." }
    ]
  }
}
```

## Layout of the code

Each grid with columns gets a title comment, and each column a comment with its number and header, followed by a blank line before the next one. The command of a column is split with `;`: the data, the appearance (header, width, alignment, picture) and one line for each other clause. The `oCol:` lines stay indented under their column. Buttons that follow each other share one title, without blank lines between them. Saving the screen in the designer rewrites a region written in the old layout; comments typed inside the region are not kept. When the linked `.prg` has no `// designer:begin` region, the status bar says it was not updated.
