import type { LayoutProperties } from "./layout.js";
export interface LayoutBreakpoint {
    minWidth: number;
    layout: LayoutProperties;
}
export type ResponsiveLayout = readonly LayoutBreakpoint[];
interface ResponsiveBinding {
    release(): void;
    current(): Map<string, string | null>;
}
export declare function bindResponsiveLayout(document: Document, rules: ResponsiveLayout, onChange: () => void): ResponsiveBinding;
export {};
