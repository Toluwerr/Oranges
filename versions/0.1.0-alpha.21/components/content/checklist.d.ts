import type { ComponentHandle } from "../contract.js";
export interface ChecklistItem {
    id: string;
    label: string;
    disabled?: boolean;
}
export interface ChecklistProps {
    label: string;
    checked: readonly string[];
    disabled: boolean;
    onChange: ((checked: readonly string[], id: string) => void) | null;
}
export type ChecklistHandle = ComponentHandle<ChecklistProps, HTMLUListElement>;
export declare function createChecklist(items: readonly ChecklistItem[], options: Pick<ChecklistProps, "label"> & Partial<ChecklistProps>, ownerDocument?: Document): ChecklistHandle;
