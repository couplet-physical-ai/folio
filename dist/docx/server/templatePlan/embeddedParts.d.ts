/** An embedded package (a workbook, a document, a presentation). */
export declare const PACKAGE_RELATIONSHIP_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/package";
/** Relationship types whose target travels whole with its object. */
export declare const EMBEDDED_RELATIONSHIP_TYPES: ReadonlySet<string>;
/** Whether a part of `relationshipType` is a picture (else an embedding). */
export declare const isPicturePart: (relationshipType: string) => boolean;
/**
 * The content type the output declares for a carried part, or undefined
 * when its extension is not one the output can declare for that kind.
 */
export declare const embeddedContentType: (relationshipType: string, extension: string) => string | undefined;
/** The extension of a package path, lower case; empty without one. */
export declare const extensionOf: (path: string) => string;
