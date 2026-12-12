type StyleScope = Document | ShadowRoot;
export declare function getStyleScope(element: HTMLElement): StyleScope;
export declare function retainStyle(scope: StyleScope, css: string): () => void;
export {};
