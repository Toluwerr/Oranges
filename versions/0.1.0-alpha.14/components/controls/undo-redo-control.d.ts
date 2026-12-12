import type { ComponentHandle } from "../contract.js";
export interface UndoRedoControlProps {
    label: string;
    canUndo: boolean;
    canRedo: boolean;
    disabled: boolean;
    onUndo: (() => void) | null;
    onRedo: (() => void) | null;
}
export type UndoRedoControlHandle = ComponentHandle<UndoRedoControlProps, HTMLDivElement>;
export declare function createUndoRedoControl(options?: Partial<UndoRedoControlProps>, ownerDocument?: Document): UndoRedoControlHandle;
