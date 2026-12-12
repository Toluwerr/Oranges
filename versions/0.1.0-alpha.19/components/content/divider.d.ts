import type { ComponentHandle } from "../contract.js";
export interface DividerProps {
    orientation: "horizontal" | "vertical";
    decorative: boolean;
}
export declare function createDivider(options?: Partial<DividerProps>, ownerDocument?: Document): ComponentHandle<DividerProps, HTMLHRElement>;
