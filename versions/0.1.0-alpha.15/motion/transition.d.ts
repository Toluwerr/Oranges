import type { ElementHandle } from "../core/index.js";
export interface TransitionOptions {
    duration?: number;
    easing?: string;
}
export interface TransitionHandle {
    readonly disposed: boolean;
    play(forward: boolean): Promise<boolean>;
    dispose(): void;
}
export declare function createTransition(handle: ElementHandle, frames: readonly [Keyframe, Keyframe], options?: TransitionOptions): TransitionHandle;
