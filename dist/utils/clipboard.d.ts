import type { Paragraph, Run } from "../types/document.js";
/**
 * Clipboard content format
 */
export type ClipboardContent = {
    /** Plain text representation */
    plainText: string;
    /** HTML representation */
    html: string;
    /** Internal format (JSON) for preserving full formatting */
    internal?: string;
};
/**
 * Parsed clipboard content
 */
export type ParsedClipboardContent = {
    /** Runs parsed from clipboard */
    runs: Run[];
    /** Whether content came from Word */
    fromWord: boolean;
    /** Whether content came from our editor */
    fromEditor: boolean;
    /** Original plain text */
    plainText: string;
};
/**
 * Options for clipboard operations
 */
export type ClipboardOptions = {
    /** Whether to include formatting in copy */
    includeFormatting?: boolean;
    /** Whether to clean Word-specific formatting */
    cleanWordFormatting?: boolean;
    /** Callback for handling errors */
    onError?: (error: Error) => void;
};
export { CLIPBOARD_TYPES, getClipboardImageFiles, getStandaloneClipboardImageFiles, INTERNAL_CLIPBOARD_TYPE, } from "./clipboardFiles.js";
/**
 * Copy runs to clipboard with formatting
 */
export declare function copyRuns(runs: Run[], options?: ClipboardOptions): Promise<boolean>;
/**
 * Copy paragraphs to clipboard with formatting
 */
export declare function copyParagraphs(paragraphs: Paragraph[], options?: ClipboardOptions): Promise<boolean>;
/**
 * Convert runs to clipboard content (HTML and plain text)
 */
export declare function runsToClipboardContent(runs: Run[], includeFormatting?: boolean): ClipboardContent;
/**
 * Convert paragraphs to clipboard content
 */
export declare function paragraphsToClipboardContent(paragraphs: Paragraph[], includeFormatting?: boolean): ClipboardContent;
/**
 * Write content to clipboard
 */
export declare function writeToClipboard(content: ClipboardContent): Promise<boolean>;
/**
 * Read content from clipboard
 */
export declare function readFromClipboard(options?: ClipboardOptions): Promise<ParsedClipboardContent | null>;
/**
 * Handle paste event
 */
export declare function handlePasteEvent(event: ClipboardEvent, options?: ClipboardOptions): ParsedClipboardContent | null;
/**
 * Parse HTML from clipboard
 */
export declare function parseClipboardHtml(html: string, plainText: string, cleanWordFormatting?: boolean): ParsedClipboardContent;
/**
 * Check if HTML is from Microsoft Word
 */
export declare function isWordHtml(html: string): boolean;
/**
 * Check if HTML is from our editor
 */
export declare function isEditorHtml(html: string): boolean;
/**
 * Sanitize inbound clipboard HTML at the paste trust boundary.
 *
 * Comments and XML declarations are stripped with linear scanners. When a
 * browser `window` is available, DOMPurify removes scripts, event handlers,
 * and dangerous URLs before any DOM walk. Without a window (unit stubs / SSR)
 * the linear cleaners still run; the live editor path always has `window`.
 */
export declare function sanitizeInboundClipboardHtml(html: string): string;
/**
 * Clean Microsoft Word HTML
 */
export declare function cleanWordHtml(html: string): string;
/**
 * Convert HTML to runs
 */
export declare function htmlToRuns(html: string, plainTextFallback: string): Run[];
/**
 * Create clipboard keyboard handlers for an editor
 */
export declare function createClipboardHandlers(options: {
    onCopy?: () => {
        runs: Run[];
    } | null;
    onCut?: () => {
        runs: Run[];
    } | null;
    onPaste?: (content: ParsedClipboardContent) => void;
    clipboardOptions?: ClipboardOptions;
}): {
    handleCopy: (event: ClipboardEvent) => Promise<void>;
    handleCut: (event: ClipboardEvent) => Promise<void>;
    handlePaste: (event: ClipboardEvent) => void;
    handleKeyDown: (event: KeyboardEvent) => Promise<void>;
};
declare const _default_1: {
    copyRuns: typeof copyRuns;
    copyParagraphs: typeof copyParagraphs;
    readFromClipboard: typeof readFromClipboard;
    handlePasteEvent: typeof handlePasteEvent;
    htmlToRuns: typeof htmlToRuns;
    cleanWordHtml: typeof cleanWordHtml;
    isWordHtml: typeof isWordHtml;
    isEditorHtml: typeof isEditorHtml;
    createClipboardHandlers: typeof createClipboardHandlers;
};
export default _default_1;
