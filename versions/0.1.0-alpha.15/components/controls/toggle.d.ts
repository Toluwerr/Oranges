import type { ComponentHandle } from "../contract.js";
export interface ToggleProps {
    label: string;
    checked: boolean;
    disabled: boolean;
    onChange: ((checked: boolean, event: MouseEvent) => void) | null;
}
export type ToggleHandle = ComponentHandle<ToggleProps, HTMLButtonElement>;
export declare function createToggle(options: Pick<ToggleProps, "label"> & Partial<Omit<ToggleProps, "label">>, ownerDocument?: Document): ToggleHandle;
