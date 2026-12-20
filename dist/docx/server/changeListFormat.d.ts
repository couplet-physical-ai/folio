import { Result } from "better-result";
import { type NumberFormat } from "@stll/docx-core/model";
import { type AppliedDocumentOp, DocumentOpRefusal, type EditorIntentMode, type OpStory } from "@stll/docx-core/ops";
import type { Document } from "../../types/document.js";
export type ChangeListFormatOptions = {
    sourceNumId: number;
    /** Level whose format changes. Each paragraph retains its own level. */
    level: number;
    numFmt: Exclude<NumberFormat, "custom">;
    lvlText?: string;
    /** Omit to retain the source definition's start and start override. */
    start?: number;
    /** Defaults to the main story. */
    story?: OpStory;
    /** Omit to change every member of the instance in the story. */
    paragraphIds?: readonly string[];
    mode: EditorIntentMode;
};
/** Clone one list instance and rebind the selected paragraphs as one edit. */
export declare const changeListFormat: (document: Document, { sourceNumId, level, numFmt, lvlText, start, story, paragraphIds, mode, }: ChangeListFormatOptions) => Result<AppliedDocumentOp, DocumentOpRefusal>;
