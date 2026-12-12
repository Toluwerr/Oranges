import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export interface ListProps {
    markers: boolean;
    density: "compact" | "regular";
}
export interface ListOptions extends Partial<ListProps> {
    ordered?: boolean;
}
export interface ListHandle extends ComponentHandle<ListProps, HTMLUListElement | HTMLOListElement> {
    addItem(content?: string | ElementHandle): ElementHandle<HTMLLIElement>;
}
export declare function createList(options?: ListOptions, ownerDocument?: Document): ListHandle;
