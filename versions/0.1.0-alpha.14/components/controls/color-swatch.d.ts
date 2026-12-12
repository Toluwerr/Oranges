import type { ComponentHandle } from "../contract.js";
export interface ColorSwatchProps {
    color: string;
    label: string;
    selected: boolean;
    disabled: boolean;
    onSelect: ((color: string) => void) | null;
}
export type ColorSwatchHandle = ComponentHandle<ColorSwatchProps, HTMLButtonElement>;
export declare function createColorSwatch(options: Pick<ColorSwatchProps, "color"> & Partial<ColorSwatchProps>, ownerDocument?: Document): ColorSwatchHandle;
