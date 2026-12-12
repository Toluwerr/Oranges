export interface VirtualRange {
    readonly start: number;
    readonly end: number;
}
export declare function visibleRows(count: number, height: number, gap: number, viewport: number, offset: number, overscan: number): VirtualRange;
export interface VariableRows {
    readonly count: number;
    readonly total: number;
    top(index: number): number;
    height(index: number): number;
    itemHeight(index: number): number;
    visible(viewport: number, offset: number, overscan: number): VirtualRange;
}
export declare function createVariableRows<T>(items: readonly T[], columns: number, gap: number, getHeight: (item: T, index: number) => number): VariableRows;
