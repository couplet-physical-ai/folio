type TableOfContentsStyleIdentity = {
    styleId: string | undefined;
    styleName?: string;
};
/** Resolve a built-in TOC entry style without relying on its localized style id. */
export declare const tableOfContentsStyleLevel: ({ styleId, styleName, }: TableOfContentsStyleIdentity) => number | undefined;
export {};
