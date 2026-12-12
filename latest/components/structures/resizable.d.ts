import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export type ResizeAxes = "horizontal" | "vertical" | "both";
export interface ResizeDimensions {
    readonly width: number;
    readonly height: number;
}
export interface ResizableProps extends ResizeDimensions {
    label: string;
    axes: ResizeAxes;
    minWidth: number;
    maxWidth: number;
    minHeight: number;
    maxHeight: number;
    step: number;
    disabled: boolean;
    onChange: ((size: ResizeDimensions) => void) | null;
}
export interface ResizableHandle extends ComponentHandle<ResizableProps, HTMLDivElement> {
    readonly content: ElementHandle<HTMLDivElement>;
    resize(size: Partial<ResizeDimensions>): this;
}
export declare function createResizable(options?: Partial<ResizableProps>, ownerDocument?: Document): ResizableHandle;
