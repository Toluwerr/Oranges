import type { ComponentHandle } from "../contract.js";
export interface CircularProgressProps {
    label: string;
    value: number;
    max: number;
    size: "small" | "medium" | "large";
    showValue: boolean;
}
export type CircularProgressHandle = ComponentHandle<CircularProgressProps, HTMLDivElement>;
export declare function createCircularProgress(options: Pick<CircularProgressProps, "label"> & Partial<CircularProgressProps>, ownerDocument?: Document): CircularProgressHandle;
