import type { ElementHandle, LayoutProperties, LayoutValue } from "../core/index.js";
export type BoxOptions = LayoutProperties;
export type ContentContainerOptions = LayoutProperties;
export interface SpacerOptions {
    size?: LayoutValue;
    grow?: number;
}
export declare function createBox(options?: BoxOptions, ownerDocument?: Document): ElementHandle<HTMLDivElement>;
export declare function createContainer(options?: ContentContainerOptions, ownerDocument?: Document): ElementHandle<HTMLDivElement>;
export declare function createSpacer(options?: SpacerOptions, ownerDocument?: Document): ElementHandle<HTMLDivElement>;
