import type { ComponentHandle } from "../contract.js";
export interface CheckboxProps {
    label: string;
    checked: boolean;
    indeterminate: boolean;
    disabled: boolean;
    required: boolean;
    name: string;
    value: string;
    onChange: ((checked: boolean, event: Event) => void) | null;
}
export type CheckboxHandle = ComponentHandle<CheckboxProps, HTMLInputElement>;
export declare function createCheckbox(options: Pick<CheckboxProps, "label"> & Partial<Omit<CheckboxProps, "label">>, ownerDocument?: Document): CheckboxHandle;
