import type { ElementHandle, ElementProperties } from "./types.js";
export declare function createElement<K extends keyof HTMLElementTagNameMap>(tag: K, properties?: ElementProperties, ownerDocument?: Document): ElementHandle<HTMLElementTagNameMap[K]>;
export declare function createElement(tag: string, properties?: ElementProperties, ownerDocument?: Document): ElementHandle;
export declare function adoptElement<E extends HTMLElement>(element: E): ElementHandle<E>;
export declare function registerElementStyle(handle: ElementHandle, css: string): () => void;
