import type { ElementHandle } from "../../core/index.js";
import type { ComponentHandle } from "../contract.js";
export interface AccordionItem {
    id: string;
    title: string;
}
export interface AccordionProps {
    multiple: boolean;
    expanded: readonly string[];
    onChange: ((expanded: readonly string[]) => void) | null;
}
export interface AccordionHandle extends ComponentHandle<AccordionProps, HTMLDivElement> {
    getContent(id: string): ElementHandle<HTMLDivElement>;
}
export declare function createAccordion(items: readonly AccordionItem[], options?: Partial<AccordionProps>, ownerDocument?: Document): AccordionHandle;
