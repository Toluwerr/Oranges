import type { ComponentHandle } from "../contract.js";
export interface ColorPickerProps {
    label: string;
    value: string;
    disabled: boolean;
    onChange: ((value: string) => void) | null;
}
export type ColorPickerHandle = ComponentHandle<ColorPickerProps, HTMLDivElement>;
export declare function createColorPicker(options: Pick<ColorPickerProps, "label"> & Partial<ColorPickerProps>, ownerDocument?: Document): ColorPickerHandle;
