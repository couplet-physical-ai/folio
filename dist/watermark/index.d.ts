/**
 * Headless API for the document watermark.
 *
 * Mirrors the `content-controls` module's shape: pure functions that
 * read and write a `Document` immutably. Word stores watermarks inside
 * header parts; folio's getter scans every header and returns the
 * first watermark found, and the setter writes the modeled watermark
 * to every header part so all sections render it.
 */
import type { Document, Watermark } from "../types/document.js";
import type { DeepReadonly, ReadonlyDocument } from "../types/documentModel.js";
export type { Watermark, TextWatermark, PictureWatermark, } from "../types/document.js";
/**
 * Whether `target` is safe to save as a watermark picture's external image
 * relationship. A watermark dialog lets an author type an arbitrary string
 * for this field; without a scheme check it becomes a `TargetMode="External"`
 * relationship verbatim (see `docx/rezip.ts`), which would let a `file:` URL
 * or UNC path (`\\host\share\...`) into the exported `.docx` — a resource
 * whatever later opens the file (e.g. Word) would try to resolve. Only
 * `http:`/`https:` targets are allowed.
 */
export declare function isAllowedExternalWatermarkImageUrl(target: string): boolean;
/**
 * Read the document's watermark. Walks every header part and returns
 * the first watermark encountered (header insertion order). Returns
 * `undefined` when no header carries one.
 */
export declare function getDocumentWatermark(doc: Document): Watermark | undefined;
export declare function getDocumentWatermark(doc: ReadonlyDocument): DeepReadonly<Watermark> | undefined;
/**
 * Set (or clear) the document's watermark. Writes the modeled `watermark` to
 * every existing header part (clearing the captured raw VML so the serializer
 * synthesizes from the model), then extends coverage to the header parts a
 * document needs but lacks — see {@link ensureWatermarkHeaderCoverage}. Pass
 * `undefined` to remove the watermark from every header.
 */
export declare function setDocumentWatermark(doc: Document, watermark: Watermark | undefined): Document;
/**
 * Ensure the watermark shows on every page it should, even when the header
 * parts a section needs are missing:
 *
 * - A document with no headers at all gets a default header carrying the
 *   watermark.
 * - A section with `w:titlePg` but no first-page header gets one (so the
 *   watermark appears on the cover page, which would otherwise be blank).
 * - When `w:evenAndOddHeaders` is on but a section has no even header, one is
 *   created (so even pages are covered).
 *
 * A typed header is only created for a section that cannot inherit one of that
 * type from itself or a preceding section (Word inherits forward only), so
 * existing headers — and the watermark already written to them — are preserved.
 * Created headers use freshly minted rIds that the save pipeline materializes
 * into real parts.
 */
export declare function ensureWatermarkHeaderCoverage(doc: Document, watermark: Watermark): Document;
