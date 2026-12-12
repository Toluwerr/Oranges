import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export interface TableColumn {
    label: string;
    align?: "start" | "center" | "end";
}
export type TableCell = string | number | ElementHandle | null;
export interface TableProps {
    label: string;
    density: "compact" | "regular";
}
export interface TableRowHandle extends ElementHandle<HTMLTableRowElement> {
    readonly cells: readonly ElementHandle<HTMLTableCellElement>[];
}
export interface TableHandle extends ComponentHandle<TableProps, HTMLTableElement> {
    readonly headerCells: readonly ElementHandle<HTMLTableCellElement>[];
    addRow(values: readonly TableCell[]): TableRowHandle;
}
export declare function createTable(columns: readonly TableColumn[], options?: Partial<TableProps>, ownerDocument?: Document): TableHandle;
