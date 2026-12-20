import type { ParseContext } from "./parseContext.js";
import { type XmlElement } from "./xmlParser.js";
type NoteKind = "footnote" | "endnote";
type MarkNoteImportOptions = {
    root: XmlElement;
    note?: NoteKind;
    context: ParseContext | undefined;
};
/** Mark XML for verbatim capture by the run parser. The flag follows XML clones. */
export declare const markMisplacedAutomaticNoteMarks: ({ root, note, context, }: MarkNoteImportOptions) => void;
export declare const isMisplacedAutomaticNoteMark: (element: XmlElement) => boolean;
export {};
