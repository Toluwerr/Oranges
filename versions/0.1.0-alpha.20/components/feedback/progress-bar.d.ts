import type { ComponentHandle } from "../contract.js";
export type ProgressBarSize = "small" | "medium" | "large";
export interface ProgressBarProps {
    label: string;
    value: number | null;
    max: number;
    size: ProgressBarSize;
}
export type ProgressBarHandle = ComponentHandle<ProgressBarProps, HTMLProgressElement>;
export declare function createProgressBar(options: Pick<ProgressBarProps, "label"> & Partial<Omit<ProgressBarProps, "label">>, ownerDocument?: Document): ProgressBarHandle;
