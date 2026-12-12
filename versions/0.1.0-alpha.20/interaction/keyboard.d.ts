import type { ElementHandle } from "../core/index.js";
export interface KeyAction {
    key: string;
    action: (event: KeyboardEvent) => void;
}
export declare function bindKeyActions(handle: ElementHandle, actions: readonly KeyAction[]): () => void;
