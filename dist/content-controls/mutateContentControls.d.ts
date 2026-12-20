/**
 * Pure (immutable) write helpers for block-level content controls.
 *
 * Each helper returns a brand-new `Document` with the requested mutation
 * applied; the original document is never touched. Locked controls and
 * type-incompatible operations throw a tagged error unless `{ force: true }`
 * is passed. `w15:repeatingSection` controls cannot be unwrapped — doing so
 * would orphan their w15 row items.
 */
import type { BlockContent, Document, SdtProperties } from "../types/document.js";
import type { ContentControlFilter } from "./findContentControls.js";
type ForceOption = {
    force?: boolean;
};
export type SetContentControlContentInput = string | BlockContent[];
export type SetContentControlValueInput = {
    kind: "dropdown";
    value: string;
} | {
    kind: "checkbox";
    checked: boolean;
} | {
    kind: "date";
    date: string;
};
/**
 * Refuse content mutations (setContentControlContent /
 * setContentControlValue) when `w:lock` forbids them.
 *
 * Per OOXML §17.5.2.16:
 * - `contentLocked` blocks content edits but allows the container to be
 *   removed.
 * - `sdtContentLocked` blocks both.
 * - `sdtLocked` blocks only container removal, NOT content edits.
 */
export declare const isContentLocked: (lock: SdtProperties["lock"]) => lock is "contentLocked" | "sdtContentLocked";
/**
 * Replace a control's inner content. Plain text becomes one paragraph; an
 * explicit `BlockContent[]` is deep-cloned to preserve immutability. The
 * `showingPlcHdr` flag is cleared so the new content is not styled as
 * placeholder.
 *
 * Applies to SDTs in the main body AND inside `doc.package.footnotes` /
 * `doc.package.endnotes`. NOTE: save-path propagation for note SDTs is a
 * known follow-up — `repackDocxFromRaw` currently replays
 * `word/footnotes.xml` and `word/endnotes.xml` verbatim from the source
 * zip, so changes to note SDTs land on the in-memory model but the
 * saved DOCX still contains the original note text. Read APIs
 * (`findContentControls`, `getFootnoteText`) reflect the update in the
 * same session; persisting requires extending the selective-save layer
 * to re-serialize note parts.
 */
export declare function setContentControlContent(doc: Document, filter: ContentControlFilter, input: SetContentControlContentInput, options?: ForceOption): Document;
/**
 * Set a structured value on a typed control. Dropdown / checkbox / date
 * each get their own input shape so the input is type-checked at the
 * call site.
 */
export declare function setContentControlValue(doc: Document, filter: ContentControlFilter, input: SetContentControlValueInput, options?: ForceOption): Document;
/**
 * Remove a control. With `{ keepContent: true }` the inner blocks survive
 * in-place; otherwise the control and its children are dropped. Refuses to
 * unwrap a `w15:repeatingSection` (would orphan w15 row items).
 */
export declare function removeContentControl(doc: Document, filter: ContentControlFilter, options?: ForceOption & {
    keepContent?: boolean;
}): Document;
export {};
