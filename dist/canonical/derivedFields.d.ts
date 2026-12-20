import { type ReplaceInlineOp } from "@stll/docx-core/ops";
import type { Document, Paragraph } from "../types/document.js";
import type { FolioDerivedFields, FolioFieldInsertion } from "../types/fields.js";
/**
 * The operations that bring the owned fields of a document's main story to
 * the display texts the host derives for them: one whole-paragraph
 * replacement per paragraph a field of which shows something else. None when
 * every field already shows its text.
 */
export declare const derivedFieldOps: (document: Document, { owns, displayTexts }: FolioDerivedFields) => ReplaceInlineOp[];
/** The paragraph fragment an inserted field goes in as: the field alone. */
export declare const fieldInsertionParagraph: ({ instruction, displayText, locked, }: FolioFieldInsertion) => Paragraph;
