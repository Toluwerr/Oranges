import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export interface ToolbarProps {
    label: string;
    orientation: "horizontal" | "vertical";
}
export interface ToolbarHandle extends ComponentHandle<ToolbarProps, HTMLDivElement> {
    readonly leading: ElementHandle<HTMLDivElement>;
    readonly trailing: ElementHandle<HTMLDivElement>;
}
export declare function createToolbar(options?: Partial<ToolbarProps>, ownerDocument?: Document): ToolbarHandle;
