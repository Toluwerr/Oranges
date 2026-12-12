import type { ComponentHandle } from "../contract.js";
export type SpinnerSize = "small" | "medium" | "large";
export type SpinnerTone = "accent" | "default" | "inherit";
export interface SpinnerProps {
    label: string;
    size: SpinnerSize;
    tone: SpinnerTone;
}
export type SpinnerHandle = ComponentHandle<SpinnerProps, HTMLSpanElement>;
export declare function createSpinner(options?: Partial<SpinnerProps>, ownerDocument?: Document): SpinnerHandle;
