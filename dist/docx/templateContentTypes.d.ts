/** Main-part content types of a template, and the document type each becomes. */
export declare const TEMPLATE_MAIN_TYPES: ReadonlyMap<string, string>;
/**
 * Register the main part of a template as a document's. A registry that does
 * not call the part a template stays as it is.
 */
export declare const documentContentTypes: (xml: string, partName: string) => string;
