import type { ComponentHandle } from "../contract.js";
export type ImageFit = "contain" | "cover" | "fill" | "scale-down";
export type ImageLoading = "eager" | "lazy";
export interface ImageProps {
    src: string;
    alt: string;
    fit: ImageFit;
    loading: ImageLoading;
    onLoad: ((event: Event) => void) | null;
    onError: ((event: Event) => void) | null;
}
export declare function createImage(options: Pick<ImageProps, "src" | "alt"> & Partial<Omit<ImageProps, "src" | "alt">>, ownerDocument?: Document): ComponentHandle<ImageProps, HTMLImageElement>;
