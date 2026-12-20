type ContentTypePart = {
    partName: string;
    contentType: string;
};
/** Resolve an override before an extension default, using canonical package paths. */
export declare const readContentTypes: (xml: string) => {
    rootName: string;
    overrides: Map<string, string>;
    defaults: Map<string, string>;
    contentTypeOf: (name: string) => string | undefined;
};
/** Register a package part without rewriting authored content-type entries. */
export declare const registerContentTypeParts: (xml: string, parts: readonly ContentTypePart[]) => string;
/**
 * Register one part under `contentType`, replacing an override that gives it
 * another; a registry that names the type already stays as it is.
 */
export declare const ensureContentTypePart: (xml: string, part: ContentTypePart) => string;
/**
 * Give one existing part the content type its replacement bytes have: the
 * part's own overrides go, and an override is registered unless the
 * extension's default already names the type. Without a type the part is
 * being removed, so only its overrides go.
 */
export declare const replaceContentTypePart: (xml: string, part: {
    partName: string;
    contentType: string | undefined;
}) => string;
export {};
