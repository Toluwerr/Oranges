import type { ComponentHandle } from "../contract.js";
export type SectionHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export interface SectionProps {
    title: string;
}
export interface SectionOptions extends Partial<SectionProps> {
    headingLevel?: SectionHeadingLevel;
}
export declare function createSection(options?: SectionOptions, ownerDocument?: Document): ComponentHandle<SectionProps, HTMLElement>;
