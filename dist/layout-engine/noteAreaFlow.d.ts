/**
 * Note areas that flow with the body (ECMA-376 §17.11).
 *
 * Endnotes are collected after the last body block of the document, or of a
 * section, and paginate exactly as body content does. Two things set them
 * apart from the body: the area opens with its `w:separator` story, and every
 * page the area continues onto opens with its `w:continuationSeparator` story.
 * Both stories draw their separator mark as a horizontal rule.
 */
import type { PageTopContinuation, Paginator } from "./paginator.js";
import { type FlowBlock, type Layout, type Measure, type NoteAreaLayout } from "./types.js";
/**
 * The continuation separator a page opens with while a note area continues
 * onto it. Its space after collapses with the next note paragraph's space
 * before, as between any two paragraphs.
 */
export declare function createNoteAreaContinuation(noteAreas: NoteAreaLayout | undefined, paginator: Paginator): PageTopContinuation | undefined;
/** Whether laying out `block` continues a note area onto any page it opens. */
export declare function continuesNoteArea(noteAreas: NoteAreaLayout | undefined, block: FlowBlock): boolean;
/**
 * Record note identities and where each separator mark landed. A rule is centred
 * on the first line of the separator paragraph: a `w:separator` spans part of the column and a
 * `w:continuationSeparator` all of it.
 */
export declare function annotateNoteAreas(layout: Layout, blocks: readonly FlowBlock[], measures: readonly Measure[], noteAreas: NoteAreaLayout | undefined): Layout;
