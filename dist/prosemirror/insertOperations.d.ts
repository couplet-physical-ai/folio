/**
 * Insert Operations
 *
 * View-level helpers that run the editor's structural insert commands against a
 * live `EditorView`. They are thin ergonomic wrappers over the registered
 * ProseMirror commands (`insertTable`, `insertPageBreak`, `generateTOC`) and the
 * image-from-file command, so a consumer wiring toolbar handlers does not have
 * to know each command's calling convention (factory vs. plain `Command`).
 */
import type { EditorView } from "prosemirror-view";
import { ImageFileError, type ImageFileOutcome, insertImageFromFile } from "./commands/image.js";
import type { GenerateTableOfContentsOptions } from "./commands/index.js";
export { ImageFileError, type ImageFileOutcome, insertImageFromFile };
/** Insert a `rows × columns` table at the current selection. */
export declare function insertTableInView(view: EditorView, rows: number, columns: number): boolean;
/** Insert a page break at the current selection. */
export declare function insertPageBreakInView(view: EditorView): boolean;
/**
 * Generate (or refresh) a table of contents from the document's headings.
 *
 * `title` is the caller's because this layer has no locale — see
 * {@link GenerateTableOfContentsOptions}.
 */
export declare function insertTableOfContentsInView(view: EditorView, options: GenerateTableOfContentsOptions): boolean;
