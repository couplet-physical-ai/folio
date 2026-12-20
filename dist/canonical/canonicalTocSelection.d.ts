import { type DocumentOp, type TextPosition } from "@stll/docx-core/ops";
type TocSelectionMapping = {
    at: TextPosition;
    after: TextPosition;
    ops: readonly DocumentOp[];
};
/** TOC insertion retains the selected text and maps its endpoints through the canonical split. */
export declare const mapTocSelection: (point: TextPosition, { at, after, ops }: TocSelectionMapping) => TextPosition;
export {};
