import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
import type { SurfaceVariant } from "./surface.js";
export interface CardProps {
    title: string;
    description: string;
    variant: SurfaceVariant;
}
export interface CardHandle extends ComponentHandle<CardProps, HTMLElement> {
    readonly content: ElementHandle<HTMLDivElement>;
    readonly footer: ElementHandle<HTMLElement>;
}
export declare function createCard(options?: Partial<CardProps>, ownerDocument?: Document): CardHandle;
