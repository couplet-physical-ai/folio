/**
 * Retarget pasted heading paragraphs at the open document's own heading style.
 *
 * The schema's `h1`–`h6` paste rule runs inside `parseDOM`, which sees no
 * document, so it can only write the English built-in id `Heading1`…`Heading6`.
 * In a document written by a localized Word the heading style is `Nadpis1` or
 * `berschrift2`, and in one folio generated from a style set the deeper levels
 * may not exist at all, so that id resolves to nothing and the pasted heading
 * loses the document's heading formatting.
 *
 * The paragraph still classifies as a heading either way — `parseDOM` also sets
 * `outlineLevel`, which is what `docx/builtInStyles.ts` reads first. This is
 * about which style the text picks up.
 *
 * Deliberately narrow: a paragraph is retargeted only when the document defines
 * no style under the id it carries. Pasting between two folio documents, or
 * within one, never reaches it. Creating a style stays an explicit command —
 * minting one here would edit `styles.xml` as a side effect of a clipboard
 * action — so a level the document does not define falls back to the deepest
 * heading it does. An `<h5>` pasted into a set that stops at `heading 4` lands
 * on that one rather than keeping an id nothing resolves.
 */
import { Slice } from "prosemirror-model";
import type { EditorView } from "prosemirror-view";
/** A `transformPasted` hook; returns the slice unchanged when nothing matches. */
export declare const retargetPastedHeadingStyles: (slice: Slice, view: EditorView) => Slice;
