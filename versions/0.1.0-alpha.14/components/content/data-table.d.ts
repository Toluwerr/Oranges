import type { ComponentHandle } from "../contract.js";
import type { TableColumn, TableHandle, TableProps } from "./table.js";
export type DataValue = string | number | null;
export interface DataRow {
    readonly id: string;
    readonly values: Readonly<Record<string, DataValue>>;
}
export interface DataColumn extends TableColumn {
    readonly key: string;
    readonly sortable?: boolean;
}
export interface DataSort {
    readonly key: string;
    readonly direction: "ascending" | "descending";
}
export interface DataTableProps {
    label: string;
    rows: readonly DataRow[];
    sort: DataSort | null;
    page: number;
    pageSize: number;
    density: TableProps["density"];
    emptyText: string;
    onSortChange: ((sort: DataSort | null) => void) | null;
    onPageChange: ((page: number) => void) | null;
}
export interface DataTableHandle extends ComponentHandle<DataTableProps, HTMLDivElement> {
    readonly table: TableHandle;
    setRows(rows: readonly DataRow[]): this;
}
export declare function createDataTable(columns: readonly DataColumn[], options: Pick<DataTableProps, "rows"> & Partial<DataTableProps>, ownerDocument?: Document): DataTableHandle;
