/**
 * DOCX-document → Markdown converter. Ported from eigenpal/docx-editor PR #595,
 * scoped to the synchronous, continuous (non-paged) `Document → string` path
 * that the skills bridge needs. The upstream paged + async + image-handler
 * variants are intentionally not ported (skill bodies have no images today);
 * they can be added later from the same branch.
 *
 * The clean-markdown preset for an AI-facing skill body is:
 *
 * ```ts
 * toMarkdown(doc, {
 *   annotations: "strip",
 *   trackedChanges: "clean",
 *   comments: "strip",
 *   hyperlinks: "inline",
 *   footnotes: "strip",
 * });
 * ```
 *
 * GFM tables are emitted automatically (simple tables → pipe tables; merged or
 * nested cells → inline HTML `<table>`). Headers/footers never appear: they
 * live outside `document.content`, which is the only block stream walked here.
 */
import type { Document } from "../types/document.js";
import type { MarkdownOptions, MarkdownResult } from "./types.js";
export type { ImageMeta, ImageRef, MarkdownOptions, MarkdownResult, } from "./types.js";
export { fromMarkdown } from "./fromMarkdown.js";
/**
 * Convert a parsed `Document` to a markdown string. Synchronous; pre-parse the
 * DOCX (e.g. via the editor or `parseDocx`) before calling.
 */
export declare function toMarkdown(doc: Document, opts?: MarkdownOptions): string;
/**
 * Like {@link toMarkdown}, but also returns the registered images and any
 * non-fatal warnings. Use when post-processing image bytes or surfacing
 * diagnostics; skill bodies only need {@link toMarkdown}.
 */
export declare function toMarkdownResult(doc: Document, opts?: MarkdownOptions): MarkdownResult;
