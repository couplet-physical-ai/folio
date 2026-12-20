import { type DocumentOp } from "@stll/docx-core/ops";
import type { Document, Watermark } from "../types/document.js";
/**
 * The canonical operation that sets (or clears) the document's watermark: the
 * header parts and section references {@link setDocumentWatermark} changes,
 * stale-checked against `doc`, so the edit journals and undoes like any other.
 * A header it creates holds one empty paragraph with a fresh id, as every
 * canonical story does.
 */
export declare const watermarkOperations: (doc: Document, watermark: Watermark | undefined) => DocumentOp[];
