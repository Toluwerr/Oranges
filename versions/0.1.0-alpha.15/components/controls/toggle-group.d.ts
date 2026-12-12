import type { ComponentHandle } from "../contract.js";
export interface ToggleGroupItem {
    id: string;
    label: string;
    disabled?: boolean;
}
export interface ToggleGroupProps {
    label: string;
    selected: readonly string[];
    disabled: boolean;
    onChange: ((selected: readonly string[], id: string) => void) | null;
}
export type ToggleGroupHandle = ComponentHandle<ToggleGroupProps, HTMLDivElement>;
export declare function createToggleGroup(items: readonly ToggleGroupItem[], options: Pick<ToggleGroupProps, "label"> & Partial<ToggleGroupProps>, ownerDocument?: Document): ToggleGroupHandle;
