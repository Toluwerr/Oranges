import type { ElementHandle } from "../core/index.js";
export interface ComponentHandle<P extends object, E extends HTMLElement = HTMLElement> extends ElementHandle<E> {
    readonly props: Readonly<P>;
    setProps(patch: Partial<P>): this;
}
export type ComponentRenderer<P extends object, E extends HTMLElement> = (handle: ElementHandle<E>, props: Readonly<P>, previous: Readonly<P> | undefined) => void;
export declare function createComponent<P extends object, E extends HTMLElement>(handle: ElementHandle<E>, initial: P, render: ComponentRenderer<P, E>): ComponentHandle<P, E>;
