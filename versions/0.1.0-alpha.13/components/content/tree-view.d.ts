import type { ComponentHandle } from "../contract.js";
import type { IconName } from "./icon.js";
export interface TreeNode {
    id: string;
    label: string;
    icon?: IconName;
    children?: readonly TreeNode[];
}
export interface TreeViewProps {
    label: string;
    expanded: readonly string[];
    selected: string | null;
    onExpand: ((expanded: readonly string[]) => void) | null;
    onSelect: ((id: string) => void) | null;
}
export type TreeViewHandle = ComponentHandle<TreeViewProps, HTMLDivElement>;
export declare function createTreeView(nodes: readonly TreeNode[], options?: Partial<TreeViewProps>, ownerDocument?: Document): TreeViewHandle;
