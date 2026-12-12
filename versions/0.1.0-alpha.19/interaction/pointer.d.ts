import type { ElementHandle } from "../core/index.js";
export interface PointerDragHandlers {
    start?: (event: PointerEvent) => boolean | void;
    move: (event: PointerEvent) => void;
    end?: (event: PointerEvent) => void;
    cancel?: () => void;
}
export declare function bindPointerDrag(handle: ElementHandle, handlers: PointerDragHandlers): () => void;
