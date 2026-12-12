import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export type SurfaceVariant = "standard" | "inset" | "raised" | "transparent";
export type SurfaceDensity = "flush" | "compact" | "regular" | "spacious";
export interface SurfaceProps {
    variant: SurfaceVariant;
    density: SurfaceDensity;
}
export declare function createSurface(options?: Partial<SurfaceProps>, ownerDocument?: Document): ComponentHandle<SurfaceProps, HTMLDivElement>;
export declare function applySurface(element: ElementHandle, props: Readonly<SurfaceProps>): void;
