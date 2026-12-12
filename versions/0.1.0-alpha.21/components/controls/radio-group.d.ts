import type { ComponentHandle } from "../contract.js";
export interface RadioOption {
    value: string;
    label: string;
    disabled?: boolean;
}
export interface RadioGroupProps {
    label: string;
    value: string | null;
    disabled: boolean;
    required: boolean;
    orientation: "horizontal" | "vertical";
    onChange: ((value: string, event: Event) => void) | null;
}
export interface RadioGroupOptions extends Partial<Omit<RadioGroupProps, "label">> {
    label: string;
    name?: string;
}
export type RadioGroupHandle = ComponentHandle<RadioGroupProps, HTMLFieldSetElement>;
export declare function createRadioGroup(items: readonly RadioOption[], options: RadioGroupOptions, ownerDocument?: Document): RadioGroupHandle;
export declare function createRadioControl(items: readonly RadioOption[], options: RadioGroupOptions, style: string, segmented: boolean, ownerDocument?: Document): RadioGroupHandle;
