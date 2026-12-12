import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
import type { VirtualRange } from "./virtual-range.js";
export interface VirtualListProps<T> {
    label: string;
    items: readonly T[];
    itemHeight: number;
    getItemHeight?: ((item: T, index: number) => number) | null;
    gap: number;
    overscan: number;
    renderItem: (item: T, index: number, document: Document) => ElementHandle;
}
export interface VirtualGridProps<T> extends VirtualListProps<T> {
    columns: number;
}
export interface VirtualCollectionHandle<T, P extends VirtualListProps<T>> extends ComponentHandle<P, HTMLDivElement> {
    getVisibleRange(): VirtualRange;
    scrollToIndex(index: number): this;
    refresh(): this;
}
export type VirtualListHandle<T> = VirtualCollectionHandle<T, VirtualListProps<T>>;
export type VirtualGridHandle<T> = VirtualCollectionHandle<T, VirtualGridProps<T>>;
export type VirtualListOptions<T> = Pick<VirtualListProps<T>, "items" | "itemHeight" | "renderItem"> & Partial<VirtualListProps<T>>;
export type VirtualGridOptions<T> = VirtualListOptions<T> & Pick<VirtualGridProps<T>, "columns">;
export declare function createVirtualList<T>(options: VirtualListOptions<T>, ownerDocument?: Document): VirtualListHandle<T>;
export declare function createVirtualGrid<T>(options: VirtualGridOptions<T>, ownerDocument?: Document): VirtualGridHandle<T>;
