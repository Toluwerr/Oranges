import type { ElementHandle } from "../core/index.js";
import type { LayoutLength, LayoutSize } from "./types.js";
export declare function cssLength(value: LayoutLength): string;
export declare function setLayoutSize<T extends ElementHandle>(handle: T, size: LayoutSize): T;
