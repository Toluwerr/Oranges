import type { ComponentHandle } from "../contract.js";
export interface TextCounterProps {
    text: string;
    mode: "characters" | "words";
    max: number | null;
}
export type TextCounterHandle = ComponentHandle<TextCounterProps, HTMLOutputElement> & {
    readonly count: number;
    readonly exceeded: boolean;
};
export declare function createTextCounter(options?: Partial<TextCounterProps>, ownerDocument?: Document): TextCounterHandle;
