/**
 * DOCX Unzipper
 *
 * Extracts all files from a DOCX ZIP archive and organizes them
 * into a structured format for further processing.
 *
 * A DOCX file is a ZIP archive containing:
 * - [Content_Types].xml - Content type declarations
 * - word/document.xml - Main document content
 * - word/styles.xml - Style definitions
 * - word/theme/theme1.xml - Theme colors and fonts
 * - word/numbering.xml - List/numbering definitions
 * - word/fontTable.xml - Font declarations
 * - word/settings.xml - Document settings
 * - word/webSettings.xml - Web settings
 * - word/header*.xml - Header content
 * - word/footer*.xml - Footer content
 * - word/footnotes.xml - Footnotes
 * - word/endnotes.xml - Endnotes
 * - word/media/* - Embedded images and media
 * - word/_rels/document.xml.rels - Relationships
 * - _rels/.rels - Package relationships
 * - docProps/core.xml - Core properties
 * - docProps/app.xml - Application properties
 */
import { type ZipArchive } from "@stll/docx-core/zip";
/**
 * Why the unzip refused a package: it passed a resource bound (size, entry
 * count, compression ratio, a size it lied about), or it names an entry
 * outside the package.
 */
export type DocxSecurityReason = "resource-limit" | "unsafe-entry-path";
export declare class DocxSecurityError extends Error {
    readonly reason: DocxSecurityReason;
    constructor(message: string, reason: DocxSecurityReason);
}
export type DocxUnzipLimits = {
    maxInputBytes: number;
    maxFiles: number;
    /**
     * Inflated bytes allowed in one XML part.
     *
     * A byte ceiling bounds the markup, not what parsing it allocates: a parsed
     * tree costs 3x to 15x the part's bytes, and the cheapest element to write
     * is the most expensive per byte. Use `maxXmlElementsPerPart` and the
     * package bounds to cap memory; this one caps text-dominated parts, where
     * bytes and cost do track each other.
     */
    maxXmlBytes: number;
    maxMediaBytes: number;
    maxFontBytes: number;
    /**
     * Inflated bytes allowed across every entry in the package.
     *
     * Same caveat as `maxXmlBytes`: this is a ceiling on what passes through
     * memory as bytes, not on what the parsed structure retains.
     */
    maxTotalUncompressedBytes: number;
    /**
     * Inflated bytes allowed per compressed byte, for each markup or text entry
     * and for the package as a whole. Binary entries are bounded by the byte
     * limits and the package ratio only, and entries and packages under 4 MiB
     * inflated are exempt.
     */
    maxCompressionRatio: number;
    /** Elements allowed in one XML part, counted before any tree is built. */
    maxXmlElementsPerPart: number;
    /** Attributes allowed in one XML part, counted before any tree is built. */
    maxXmlAttributesPerPart: number;
    /** Elements allowed across every XML part in the package. */
    maxXmlElementsPerPackage: number;
    /** Attributes allowed across every XML part in the package. */
    maxXmlAttributesPerPackage: number;
    allowedMediaMimeTypes: ReadonlySet<string>;
};
export type DocxUnzipOptions = Partial<Omit<DocxUnzipLimits, "allowedMediaMimeTypes">> & {
    allowedMediaMimeTypes?: Iterable<string>;
    /** Extract every XML part into allXml instead of only parts used by the parser. */
    extractAllXml?: boolean;
    /** Read bounded data stores for plain text content controls. */
    extractCustomXml?: boolean;
    /** Password for Agile-encrypted .docx files (Office 2010+). */
    password?: string | undefined;
};
/**
 * Raw extracted content from a DOCX file
 */
export type RawDocxContent = {
    documentXml: string | null;
    stylesXml: string | null;
    themeXml: string | null;
    numberingXml: string | null;
    fontTableXml: string | null;
    settingsXml: string | null;
    webSettingsXml: string | null;
    headers: Map<string, string>;
    footers: Map<string, string>;
    footnotesXml: string | null;
    endnotesXml: string | null;
    commentsXml: string | null;
    commentsExtensibleXml: string | null;
    commentsExtendedXml: string | null;
    documentRels: string | null;
    packageRels: string | null;
    contentTypesXml: string | null;
    corePropsXml: string | null;
    appPropsXml: string | null;
    customPropsXml: string | null;
    media: Map<string, ArrayBuffer>;
    fonts: Map<string, ArrayBuffer>;
    allXml: Map<string, string>;
    originalZip: ZipArchive;
    originalBuffer: ArrayBuffer;
    warnings: string[];
    /** True when the input was a password-protected CFB container. */
    wasEncrypted: boolean;
};
/** How {@link unzipDocx} treats the parts it does not extract. */
export type UnzipDocxBehavior = {
    /**
     * Inflate every part the unzip does not extract, within its declared size,
     * so a later read of the returned package can trust that size. Callers
     * that discard the package after reading the extracted parts can skip it.
     * Defaults to `true`.
     */
    verifyUnreadEntries?: boolean;
};
/**
 * Extract all content from a DOCX file
 *
 * @param buffer - DOCX file as ArrayBuffer
 * @returns Promise resolving to extracted content
 */
export declare function unzipDocx(buffer: ArrayBuffer, options?: DocxUnzipOptions, { verifyUnreadEntries }?: UnzipDocxBehavior): Promise<RawDocxContent>;
/** Keep extracted projections and the source ZIP aligned after parser normalization. */
export declare const replaceRawDocxXmlParts: (content: RawDocxContent, parts: ReadonlyMap<string, string>) => Promise<void>;
/**
 * Get a list of all files in the DOCX
 *
 * @param content - Extracted DOCX content
 * @returns Array of file paths
 */
export declare function getFileList(content: RawDocxContent): string[];
/**
 * Get the MIME type for a media file based on extension
 *
 * @param path - File path
 * @returns MIME type string
 */
export declare function getMediaMimeType(path: string): string;
/**
 * Convert media file to data URL
 *
 * @param data - Binary data
 * @param mimeType - MIME type
 * @returns Data URL string
 */
export declare function mediaToDataUrl(data: ArrayBuffer, mimeType: string): string;
/**
 * Extract a specific file from the original ZIP
 *
 * @param content - Extracted DOCX content
 * @param path - File path within the ZIP
 * @returns File content as string or ArrayBuffer, or null if not found
 */
export declare function extractFile(content: RawDocxContent, path: string): Promise<string | ArrayBuffer | null>;
/**
 * Check if a file exists in the DOCX
 *
 * @param content - Extracted DOCX content
 * @param path - File path to check
 * @returns true if file exists
 */
export declare function hasFile(content: RawDocxContent, path: string): boolean;
/**
 * Get summary of DOCX content
 *
 * @param content - Extracted DOCX content
 * @returns Object with file counts and presence flags
 */
export declare function getContentSummary(content: RawDocxContent): {
    hasDocument: boolean;
    hasStyles: boolean;
    hasTheme: boolean;
    hasNumbering: boolean;
    hasFontTable: boolean;
    hasFootnotes: boolean;
    hasEndnotes: boolean;
    hasComments: boolean;
    headerCount: number;
    footerCount: number;
    mediaCount: number;
    fontCount: number;
    totalFiles: number;
};
