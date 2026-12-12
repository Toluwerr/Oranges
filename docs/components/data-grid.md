# Data Grid

Data Grid uses the native Table component for editable scalar cells and keyboard navigation. Column keys and row IDs are unique. Columns are fixed at creation; rows can be replaced.

```js
const grid = UI.createDataGrid([
  { key: "name", label: "Name", editable: true },
  { key: "quantity", label: "Quantity", type: "number", editable: true }
], {
  rows: [{ id: "a", values: { name: "Notebook", quantity: 3 } }],
  onEdit: change => console.log(change)
});
root.append(grid);
grid.setCell({ rowId: "a", columnKey: "quantity" }, 5);
```

Selection uses rowId and columnKey. Arrow keys navigate cells, Home and End move to row boundaries, Ctrl+Home and Ctrl+End move to grid boundaries. Enter, F2 or double click opens an editable cell. Enter commits, Escape cancels, Tab and Shift+Tab commit and move to the next or previous cell where available. Clicking elsewhere or leaving an editor without committing cancels its draft. Invalid numeric drafts remain open with an invalid field state. Empty numeric cells commit null; text cells commit strings.

Columns are read-only unless editable is true; readOnly locks all user edits. Numeric columns accept finite numbers or null. Programmatic setCell updates any valid cell, including read-only columns. It does not emit onEdit. User edits replace the affected row and its values without mutating the supplied data, then invoke onEdit with the address, previous value and new value. User selection invokes onSelectionChange; programmatic changes do not. setRows preserves selection if its row remains, otherwise selects the first cell. setProps permits explicit selection or null. Use focusCell, startEdit, commitEdit and cancelEdit for programmatic interaction. The grid retains cell nodes for existing row IDs; replacing data cancels any current editor.

The initial implementation supports single-cell selection and renders all rows. Range selection, clipboard operations, formulas, virtualized editing, sorting and pagination are not included. Use Data Table for sorting and pagination or Virtual Grid for large noneditable collections.
