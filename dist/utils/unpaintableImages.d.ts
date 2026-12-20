/** Picture formats a document may hold and no browser draws. */
export declare const isTiffMimeType: (mimeType: string) => boolean;
export declare const isMetafileMimeType: (mimeType: string) => boolean;
/** Marks the placeholder, so a backend that draws pictures itself can tell it from a picture. */
export declare const PICTURE_PLACEHOLDER_MARK = "data-folio-preview=\"placeholder\"";
/**
 * What such a picture paints as when it could not be converted: a plain box
 * filling its frame, in place of the browser's broken-image icon. Only what
 * paints may use it. The document keeps the picture's own source, which is
 * what saving, pasting and comparing know it by.
 */
export declare const PICTURE_PLACEHOLDER_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" data-folio-preview=\"placeholder\" viewBox=\"0 0 100 100\" preserveAspectRatio=\"none\"><rect width=\"100\" height=\"100\" fill=\"#f1f3f4\" stroke=\"#c4c7c5\" stroke-width=\"2\" vector-effect=\"non-scaling-stroke\"/></svg>";
