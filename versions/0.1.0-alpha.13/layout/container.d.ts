import type { ElementHandle } from "../core/index.js";
import type { GridOptions, StackOptions } from "./types.js";
export declare function createStack(options?: StackOptions, ownerDocument?: Document): ElementHandle<HTMLDivElement>;
export declare function createGrid(options?: GridOptions, ownerDocument?: Document): ElementHandle<HTMLDivElement>;
