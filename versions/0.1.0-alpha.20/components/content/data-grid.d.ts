import type { ComponentHandle } from "../contract.js";
import type { TableColumn, TableProps } from "./table.js";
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
export declare function createDataGrid(columns: readonly GridColumn[], options: Pick<DataGridProps, "rows"> & Partial<DataGridProps>, ownerDocument?: Document): DataGridHandle;
