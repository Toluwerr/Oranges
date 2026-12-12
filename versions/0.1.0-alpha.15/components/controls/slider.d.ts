import type { ComponentHandle } from "../contract.js";
export interface SliderProps {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    name: string;
    disabled: boolean;
    onInput: ((value: number, event: Event) => void) | null;
    onChange: ((value: number, event: Event) => void) | null;
}
export type SliderHandle = ComponentHandle<SliderProps, HTMLInputElement>;
export declare function createSlider(options: Pick<SliderProps, "label"> & Partial<Omit<SliderProps, "label">>, ownerDocument?: Document): SliderHandle;
