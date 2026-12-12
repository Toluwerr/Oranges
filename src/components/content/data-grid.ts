import { createElement, registerElementStyle } from "../../core/index.js";
import { getFocusedElement } from "../../interaction/index.js";
import { defaultTokens } from "../../theme/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";
import { createInput } from "../controls/input.js";
import type { InputHandle } from "../controls/input.js";
import { createScrollArea } from "../structures/scroll-area.js";
import { createTable } from "./table.js";
import type { TableColumn, TableRowHandle, TableProps } from "./table.js";
import type { DataRow, DataValue } from "./data-table.js";

export interface GridColumn extends TableColumn {
  readonly key: string;
  readonly editable?: boolean;
  readonly type?: "text" | "number";
}
export interface GridCell {
  readonly rowId: string;
  readonly columnKey: string;
}
export interface GridEdit extends GridCell {
  readonly previous: DataValue;
  readonly value: DataValue;
}
export interface DataGridProps {
  label: string;
  rows: readonly DataRow[];
  selected: GridCell | null;
  density: TableProps["density"];
  readOnly: boolean;
  onSelectionChange: ((cell: GridCell | null) => void) | null;
  onEdit: ((edit: GridEdit) => void) | null;
}
export interface DataGridHandle extends ComponentHandle<DataGridProps, HTMLDivElement> {
  setRows(rows: readonly DataRow[]): this;
  setCell(cell: GridCell, value: DataValue): this;
  focusCell(cell: GridCell): this;
  startEdit(): boolean;
  commitEdit(): boolean;
  cancelEdit(): void;
}

const { state } = defaultTokens;
const style = `
[data-ui-data-grid] [role="gridcell"][aria-selected="true"] { background: ${state.selectedSurface}; }
[data-ui-data-grid] [role="gridcell"]:focus-visible { outline: ${state.focusWidth} solid ${state.focusRing}; outline-offset: -2px; }
[data-ui-data-grid] [role="gridcell"] { cursor: default; }
[data-ui-data-grid] [role="gridcell"] input { box-sizing: border-box; width: 100%; min-width: 0; }
`;

function equal(a: GridCell | null, b: GridCell | null): boolean {
  return a === b || (a !== null && b !== null && a.rowId === b.rowId && a.columnKey === b.columnKey);
}

export function createDataGrid(columns: readonly GridColumn[], options: Pick<DataGridProps, "rows"> & Partial<DataGridProps>, ownerDocument?: Document): DataGridHandle {
  const schema = columns.map(column => ({ ...column }));
  const keys = new Set(schema.map(column => column.key));
  if (!schema.length || keys.size !== schema.length || schema.some(column => !column.key.trim() || !column.label.trim() ||
    (column.align !== undefined && !["start", "center", "end"].includes(column.align)) ||
    (column.type !== undefined && !["text", "number"].includes(column.type)))) throw new TypeError("Invalid data grid columns");

  const first = (rows: readonly DataRow[]): GridCell | null =>
    rows.length ? { rowId: rows[0]!.id, columnKey: schema[0]!.key } : null;

  function validateValue(column: GridColumn, value: DataValue): void {
    if (value === null) return;
    if (typeof value !== "string" && (typeof value !== "number" || !Number.isFinite(value))) throw new TypeError("Invalid grid value");
    if (column.type === "number" && typeof value !== "number") throw new TypeError("Numeric columns require numbers or null");
  }

  function validate(props: Readonly<DataGridProps>): void {
    if (!props.label.trim() || !["compact", "regular"].includes(props.density)) throw new TypeError("Invalid data grid properties");
    const ids = new Set<string>();
    for (const row of props.rows) {
      if (!row.id.trim() || ids.has(row.id)) throw new TypeError("Grid rows require unique IDs");
      ids.add(row.id);
      for (const column of schema) validateValue(column, row.values[column.key] ?? null);
    }
    if (props.selected && (!ids.has(props.selected.rowId) || !keys.has(props.selected.columnKey))) throw new RangeError("Unknown grid cell");
  }

  const initial: DataGridProps = {
    label: options.label ?? "Data grid", rows: options.rows,
    selected: options.selected === undefined ? first(options.rows) : options.selected,
    density: options.density ?? "regular", readOnly: options.readOnly ?? false,
    onSelectionChange: options.onSelectionChange ?? null, onEdit: options.onEdit ?? null
  };
  validate(initial);
  const root = createElement("div", { attributes: { "data-ui-data-grid": true }, styles: { "min-width": "0", "min-height": "0" } }, ownerDocument);
  const doc = root.element.ownerDocument;
  const viewport = createScrollArea({ horizontal: true, vertical: true, label: initial.label }, doc);
  viewport.setLayout({ maxHeight: "100%" });
  const table = createTable(schema, { label: initial.label, density: initial.density }, doc);
  viewport.append(table);
  root.append(viewport);
  table.update({ attributes: { role: "grid" } });
  viewport.update({ attributes: { tabindex: null } });
  const entries = new Map<string, TableRowHandle>();
  let editing: { cell: GridCell; input: InputHandle } | null = null;

  function locate(cell: GridCell) {
    const row = entries.get(cell.rowId);
    const index = schema.findIndex(column => column.key === cell.columnKey);
    return row?.cells[index];
  }

  function clearEditor(restore: boolean): void {
    if (!editing) return;
    const current = editing;
    editing = null;
    const cell = locate(current.cell);
    current.input.dispose();
    if (cell && !cell.disposed) {
      const value = component.props.rows.find(row => row.id === current.cell.rowId)?.values[current.cell.columnKey] ?? null;
      cell.update({ text: value === null ? "" : String(value) });
      if (restore) cell.element.focus({ preventScroll: true });
    }
  }

  function setValue(cell: GridCell, value: DataValue, user: boolean): void {
    const column = schema.find(item => item.key === cell.columnKey);
    const row = component.props.rows.find(item => item.id === cell.rowId);
    if (!column || !row) throw new RangeError("Unknown grid cell");
    validateValue(column, value);
    const previous = row.values[column.key] ?? null;
    if (previous === value) return;
    component.setProps({ rows: component.props.rows.map(item =>
      item.id === cell.rowId ? { ...item, values: { ...item.values, [column.key]: value } } : item) });
    if (user) component.props.onEdit?.({ ...cell, previous, value });
  }

  function select(cell: GridCell, user: boolean): void {
    if (!locate(cell)) throw new RangeError("Unknown grid cell");
    const changed = !equal(component.props.selected, cell);
    if (changed) component.setProps({ selected: { ...cell } });
    locate(cell)?.element.focus({ preventScroll: true });
    locate(cell)?.element.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (changed && user) component.props.onSelectionChange?.({ ...cell });
  }

  function commit(restore = true): boolean {
    if (!editing) return false;
    const { cell, input } = editing;
    const column = schema.find(item => item.key === cell.columnKey)!;
    const text = input.element.value;
    const numeric = column.type === "number";
    if (numeric && text.trim() !== "" && (!Number.isFinite(Number(text)) || input.element.validity.badInput)) {
      input.setProps({ invalid: true });
      return false;
    }
    if (numeric && input.element.validity.badInput) {
      input.setProps({ invalid: true });
      return false;
    }
    const value = numeric ? text.trim() === "" ? null : Number(text) : text;
    clearEditor(restore);
    setValue(cell, value, true);
    return true;
  }

  function startEdit(): boolean {
    const cell = component.props.selected;
    if (!cell || component.props.readOnly || editing) return false;
    const column = schema.find(item => item.key === cell.columnKey);
    const target = locate(cell);
    if (!column?.editable || !target) return false;
    const value = component.props.rows.find(item => item.id === cell.rowId)!.values[column.key] ?? null;
    const input = createInput({ label: "Edit " + column.label, type: "text", value: String(value ?? ""), size: "small",
      onInput: () => { if (input.props.invalid) input.setProps({ invalid: false }); } }, doc);
    if (column.type === "number") input.update({ attributes: { inputmode: "decimal" } });
    target.update({ text: null });
    target.append(input);
    editing = { cell: { ...cell }, input };
    input.on("keydown", event => {
      if (event.isComposing || event.defaultPrevented) return;
      if (event.key === "Escape") {
        event.preventDefault(); event.stopPropagation(); clearEditor(true);
      } else if (event.key === "Enter") {
        event.preventDefault(); event.stopPropagation(); commit();
      } else if (event.key === "Tab") {
        event.preventDefault(); event.stopPropagation();
        const backward = event.shiftKey;
        if (commit() && !root.disposed) {
          const row = component.props.rows.findIndex(item => item.id === cell.rowId);
          const col = schema.findIndex(item => item.key === cell.columnKey);
          const index = row * schema.length + col + (backward ? -1 : 1);
          const next = component.props.rows[Math.floor(index / schema.length)];
          const nextColumn = schema[index % schema.length];
          if (next && nextColumn) select({ rowId: next.id, columnKey: nextColumn.key }, true);
        }
      }
    });
    input.on("focusout", () => {
      if (!root.disposed && !input.disposed && editing?.input === input) clearEditor(false);
    });
    input.element.focus({ preventScroll: true });
    input.element.select();
    return true;
  }

  function bindCell(row: TableRowHandle, rowId: string, index: number): void {
    const column = schema[index]!;
    const cell = row.cells[index]!;
    const address = { rowId, columnKey: column.key };
    cell.on("click", event => {
      if (editing && cell.element.contains(editing.input.element) && event.composedPath().includes(editing.input.element)) return;
      if (editing) clearEditor(false);
      select(address, true);
    });
    cell.on("dblclick", () => { select(address, true); if (!root.disposed) startEdit(); });
    cell.on("keydown", event => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.metaKey || event.shiftKey || event.composedPath()[0] !== cell.element) return;
      if (event.key === "Enter" || event.key === "F2") {
        event.preventDefault(); select(address, true); if (!root.disposed) startEdit(); return;
      }
      const rows = component.props.rows;
      let r = rows.findIndex(item => item.id === rowId), c = index;
      const rtl = doc.defaultView?.getComputedStyle(table.element).direction === "rtl";
      switch (event.key) {
        case "ArrowLeft": c += rtl ? 1 : -1; break;
        case "ArrowRight": c += rtl ? -1 : 1; break;
        case "ArrowUp": r--; break;
        case "ArrowDown": r++; break;
        case "Home": c = 0; if (event.ctrlKey) r = 0; break;
        case "End": c = schema.length - 1; if (event.ctrlKey) r = rows.length - 1; break;
        default: return;
      }
      event.preventDefault();
      r = Math.max(0, Math.min(rows.length - 1, r));
      c = Math.max(0, Math.min(schema.length - 1, c));
      if (rows[r]) select({ rowId: rows[r]!.id, columnKey: schema[c]!.key }, true);
    });
  }

  const component = createComponent<DataGridProps, HTMLDivElement>(root, initial, (_, props, previous) => {
    validate(props);
    const focused = getFocusedElement(doc);
    const restore = focused !== null && table.element.contains(focused);
    if (editing && (previous?.rows !== props.rows || props.readOnly || !equal(editing.cell, props.selected))) clearEditor(false);
    table.setProps({ label: props.label, density: props.density });
    table.update({ attributes: { "aria-readonly": String(props.readOnly), "aria-rowcount": props.rows.length + 1,
      "aria-colcount": schema.length, tabindex: props.rows.length ? null : 0 } });
    viewport.setProps({ label: props.label + " scroll area" });
    viewport.update({ attributes: { tabindex: null } });
    if (!previous || previous.rows !== props.rows) {
      const ids = new Set(props.rows.map(row => row.id));
      for (const [id, row] of entries) if (!ids.has(id)) { row.dispose(); entries.delete(id); }
      for (const [index, data] of props.rows.entries()) {
        let row = entries.get(data.id);
        if (!row) {
          row = table.addRow(schema.map(column => data.values[column.key] ?? null));
          entries.set(data.id, row);
          schema.forEach((_, col) => bindCell(row!, data.id, col));
        }
        row.update({ attributes: { "aria-rowindex": index + 2 } });
        const body = table.element.tBodies[0]!;
        if (body.rows[index] !== row.element) body.insertBefore(row.element, body.rows[index] ?? null);
        schema.forEach((column, col) => row!.cells[col]!.update({ text: String(data.values[column.key] ?? "") }));
      }
    }
    const active = props.selected ?? first(props.rows);
    for (const [rowId, row] of entries) schema.forEach((column, index) => {
      const address = { rowId, columnKey: column.key };
      row.cells[index]!.update({ attributes: {
        role: "gridcell", "aria-colindex": index + 1, "aria-selected": String(equal(props.selected, address)),
        "aria-readonly": String(props.readOnly || !column.editable), tabindex: equal(active, address) ? 0 : -1
      } });
    });
    if (restore && !editing && active && getFocusedElement(doc) !== locate(active)?.element) locate(active)?.element.focus({ preventScroll: true });
    else if (restore && !active) table.element.focus({ preventScroll: true });
  });
  registerElementStyle(root, style);
  const result = component as DataGridHandle;
  function assertActive(): void { if (root.disposed) throw new Error("Data grid disposed"); }
  Object.defineProperties(result, {
    setRows: { value(rows: readonly DataRow[]) {
      assertActive();
      const cell = component.props.selected;
      component.setProps({ rows, selected: cell && rows.some(row => row.id === cell.rowId) ? cell : first(rows) });
      return result;
    } },
    setCell: { value(cell: GridCell, value: DataValue) { assertActive(); setValue(cell, value, false); return result; } },
    focusCell: { value(cell: GridCell) { assertActive(); select(cell, false); return result; } },
    startEdit: { value() { assertActive(); return startEdit(); } },
    commitEdit: { value() { assertActive(); return commit(); } },
    cancelEdit: { value() { assertActive(); clearEditor(true); } }
  });
  root.addCleanup(() => { editing = null; entries.clear(); });
  return result;
}
