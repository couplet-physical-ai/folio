/**
 * Custom MIME type for internal clipboard format
 */
export declare const INTERNAL_CLIPBOARD_TYPE = "application/x-stella-folio";
/**
 * Standard clipboard MIME types
 */
export declare const CLIPBOARD_TYPES: {
    readonly HTML: "text/html";
    readonly PLAIN: "text/plain";
};
/**
 * Extract image files from clipboard data (if present).
 */
export type ClipboardDataLike = {
    files?: FileList | readonly File[] | undefined;
    getData?: ((format: string) => string) | undefined;
    items?: DataTransferItemList | readonly DataTransferItem[] | undefined;
    types?: ArrayLike<string> | undefined;
};
export declare function getClipboardImageFiles(clipboardData: ClipboardDataLike | null): File[];
/**
 * Return image files only when the clipboard has no readable editor content.
 * Rich HTML, internal payloads, and plain text must stay on the normal paste
 * path; some applications include a rendered image beside that content.
 */
export declare function getStandaloneClipboardImageFiles(clipboardData: ClipboardDataLike | null): File[];
