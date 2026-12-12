import type { RootHandle } from "../../core/index.js";
import type { DialogProps, DialogHandle } from "./dialog.js";
export type DrawerEdge = "left" | "right" | "top" | "bottom";
export type DrawerProps = DialogProps;
export type DrawerHandle = DialogHandle;
export interface DrawerOptions extends Partial<Omit<DrawerProps, "title">> {
    title: string;
    edge?: DrawerEdge;
}
export declare function createDrawer(root: RootHandle, options: DrawerOptions): DrawerHandle;
