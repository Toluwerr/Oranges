import type { ComponentHandle } from "../contract.js";
export type TextVariant = "body" | "caption" | "label" | "heading" | "title";
export type TextTone = "default" | "secondary" | "accent" | "danger";
export type TextTag = "span" | "p" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "strong" | "em" | "small";
export interface TextProps {
    text: string;
    variant: TextVariant;
    tone: TextTone;
    truncate: boolean;
}
export interface TextOptions extends Partial<TextProps> {
    as?: TextTag;
}
export declare function createText(options?: TextOptions, ownerDocument?: Document): ComponentHandle<TextProps, HTMLElement>;
