import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export interface TabItem {
    id: string;
    label: string;
    disabled?: boolean;
    closable?: boolean;
}
export interface TabsProps {
    label: string;
    selected: string;
    onChange: ((id: string) => void) | null;
    items?: readonly TabItem[];
    reorderable?: boolean;
    onClose?: ((id: string) => void) | null;
    onReorder?: ((ids: readonly string[]) => void) | null;
}
export interface TabsHandle extends ComponentHandle<TabsProps, HTMLDivElement> {
    getContent(id: string): ElementHandle<HTMLDivElement>;
    getItems(): readonly TabItem[];
    setItems(items: readonly TabItem[]): this;
    addTab(item: TabItem, index?: number): this;
    removeTab(id: string): this;
    moveTab(id: string, index: number): this;
}
export declare function createTabs(items: readonly TabItem[], options?: Partial<TabsProps>, ownerDocument?: Document): TabsHandle;
