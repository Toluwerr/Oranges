interface OverlayEntry {
    contains(path: EventTarget[]): boolean;
    dismiss(reason: "outside" | "escape"): void;
}
export declare function isOverlayDismissalPointer(event: Event): boolean;
export declare function registerOverlay(document: Document, entry: OverlayEntry): () => void;
export {};
