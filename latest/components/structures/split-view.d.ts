import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export interface SplitViewProps {
    orientation: "horizontal" | "vertical";
    position: number;
    minimum: number;
    maximum: number;
    label: string;
    disabled?: boolean;
    step?: number;
    onChange: ((position: number) => void) | null;
}
export interface SplitViewHandle extends ComponentHandle<SplitViewProps, HTMLDivElement> {
    readonly first: ElementHandle<HTMLDivElement>;
    readonly second: ElementHandle<HTMLDivElement>;
}
export declare function createSplitView(options?: Partial<SplitViewProps>, ownerDocument?: Document): SplitViewHandle;
