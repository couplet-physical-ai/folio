/**
 * The smallest set of text changes that turns one clean-text span into another.
 *
 * A direct-mode replacement (`replaceInBlock`, `replaceRange`, `replaceBlock`)
 * names the text it matched and the text it wants. Swapping the whole match
 * gives every character of the result the formatting of the first one, drops
 * the inline content controls, note references and fields the match crossed,
 * and makes a one-character edit rewrite the paragraph. The edit is the
 * difference between the two strings, so that is all the applier writes:
 *
 * - Text outside a change is not touched: its runs, marks and every inline node
 *   between its characters stay exactly as they were.
 * - A change deletes only the characters it removes (text, tabs, breaks and
 *   whole field results). Non-text inline content between those characters —
 *   bookmarks, comment anchors, drawings, content-control boundaries, rendered
 *   page breaks — stays where it was; the new text is written where the first
 *   removed character stood and takes its formatting.
 * - A pure insertion follows the character before it, with the formatting that
 *   character has, the way typed text does. At the start of the matched span
 *   there is no such character inside the match, so it takes the formatting of
 *   the first matched character. A note reference's number lends no
 *   formatting: prose beside it is not superscript.
 * - An insertion at the edge of an inline content control (`w:sdt`), a link or
 *   a comment range stays inside it only when the whole match lies inside it.
 *   Matching a control's or a link's text edits it; appending to a paragraph
 *   that ends in a checkbox or a link writes after it.
 * - A field result is one unit: a change that would cut into it is widened to
 *   the whole result, which the new text then replaces as plain text (a result
 *   cannot be partly edited; it is regenerated from the field code). A field
 *   whose displayed text the replacement keeps is never touched. A match that
 *   itself starts or ends inside a field result is refused as before
 *   (`unsupportedBlock`).
 *
 * A replacement carrying inline emphasis markup (`**bold**`) states its own
 * formatting and still replaces the match whole in direct mode.
 *
 * A change across several words is trimmed only to whole words it shares
 * with the replacement at either end ({@link planTextChanges}): the letters
 * two different words happen to share are not the same text, and keeping one
 * would leave part of a new word in the formatting of the word it replaced.
 *
 * Tracked-changes and suggested modes cut their changes from the redline diff
 * instead ({@link changesFromSegments}: word or character granularity, as the
 * caller asked), and map them onto the document by the same rules. A change
 * marks exactly the characters it removes as a deletion, which keeps their
 * runs, and writes its text as an insertion after them. The insertion's
 * formatting is not decided by the redline's cut: every character of it takes
 * the formatting the direct edit gives that character, so accepting the
 * redline leaves exactly what the direct edit writes, although the redline
 * rewrites whole words the direct edit only touches. Nothing outside a change
 * is wrapped in a revision.
 *
 * Whichever mode applies it, a replacement that rewrites characters of more
 * than one formatting reports `uniformReplacementFormatting` in its receipt.
 *
 * This module is the pure half: clean-text offsets in, changes out. The
 * applier maps each change onto the document.
 */
import { type NoteReferenceSpan } from "./note-references.js";
import { type WordDiffSegment } from "./word-diff.js";
/** Replace `source.slice(start, end)` with `text`; offsets index the source span. */
export type TextChange = {
    start: number;
    end: number;
    text: string;
};
/** A clean-text span that can only be replaced whole (a field result). */
export type AtomicTextSpan = {
    offset: number;
    length: number;
};
/** Common prefix length that never ends between the halves of a surrogate pair. */
export declare const commonPrefixLength: (a: string, b: string) => number;
/** Common suffix length that never starts between the halves of a surrogate pair. */
export declare const commonSuffixLength: (a: string, b: string) => number;
/**
 * Edits beyond which a replacement is treated as one rewrite. Bounds the diff
 * at O((N + M) * D) time and O(D^2) memory; a rewrite that large keeps
 * nothing of its source worth aligning to anyway.
 */
export declare const MAX_TOKEN_EDITS = 1024;
/**
 * The shortest edit script between two token sequences (Myers, 1986), as
 * segments of joined token text, or `null` past `maxEdits` edits.
 *
 * Deliberately the shortest one. The redline diff in `word-diff.ts` gives up
 * short matches between changes so a reader sees whole phrases replaced; an
 * edit applied directly has no reader to serve, and every token it gives up is
 * text rewritten with someone else's formatting.
 */
export declare const shortestTokenDiff: (before: readonly string[], after: readonly string[], maxEdits?: number) => WordDiffSegment[] | null;
/**
 * The changes from `source` to `replacement`, in source order and disjoint.
 *
 * Words (with their leading whitespace, and edge punctuation on its own; see
 * `tokenizeWords`) are aligned by the shortest edit script, and each changed
 * stretch is then trimmed: to whole words it shares at either end, and once
 * what is left lies within one word on both sides, to the letters that
 * actually differ. Appending a letter to a word that spans two runs leaves
 * both runs alone, and a rewrite of several words never keeps a letter two of
 * them merely happen to share. A rewrite past {@link MAX_TOKEN_EDITS}, or a
 * diff that does not reconstruct both strings exactly (it never should), is
 * one change over the whole span, trimmed the same way.
 */
export declare const planTextChanges: (source: string, replacement: string) => TextChange[];
/**
 * The changes a diff's segments describe, in source order and disjoint: each
 * run of `del` and `ins` segments between two `equal` ones is one change,
 * exactly as wide as the segments say. A redline's segments come cut to the
 * granularity its reader asked for, so they are not trimmed further.
 */
export declare const changesFromSegments: (segments: readonly WordDiffSegment[]) => TextChange[];
/**
 * `changes` widened so none cuts into an atomic span, then merged where the
 * widening made two overlap. A widened change re-emits the source text it
 * absorbed, so applying the result still yields exactly the replacement.
 *
 * `spans` are in the same coordinates as the changes (the source span's).
 */
export declare const widenChangesToAtomicSpans: (source: string, changes: readonly TextChange[], spans: readonly AtomicTextSpan[]) => TextChange[];
/**
 * `changes` cut around every atomic span (a field result) that `kept`, another
 * plan of the same replacement, leaves untouched.
 *
 * A redline's changes are cut for a reader and may swallow a field whose
 * displayed text the replacement repeats; rewriting it deletes the field and
 * inserts its text as plain text, which the direct edit, keeping the field,
 * never does. Cutting the change around the field keeps it in both modes,
 * and a piece of the cut that no longer changes anything is dropped. Where
 * the field's text does not stand in the change's new text exactly where
 * `kept` puts it, the change is left whole.
 */
export declare const keepAtomicSpans: (source: string, replacement: string, changes: readonly TextChange[], kept: readonly TextChange[], spans: readonly AtomicTextSpan[]) => TextChange[];
/** `source` with `changes` applied; the invariant the planner owes. */
export declare const applyTextChanges: (source: string, changes: readonly TextChange[]) => string;
/** The marks that give text a background: a highlight or run shading. */
export declare const BACKGROUND_MARK_NAMES: ReadonlySet<string>;
/** A matched span's characters, by span-local index, for {@link touchedBackgroundStretches}. */
type BackgroundSpan = {
    length: number;
    hasBackground: (index: number) => boolean;
};
/**
 * The span-local indices of every background (highlight or shading) stretch
 * a change touches: the characters a change removes, or the two either side
 * of a pure insertion, and each neighbour with a background of one with a
 * background among them, within the span.
 *
 * Text written onto a highlighted value is new text, so the marker saying
 * "fill this in" must not survive on it, and changing one digit of a
 * highlighted amount still fills the whole amount. Background elsewhere in
 * the match is left alone.
 */
export declare const touchedBackgroundStretches: (changes: readonly TextChange[], { length, hasBackground }: BackgroundSpan) => Set<number>;
type PlanChanges = (source: string, replacement: string) => readonly TextChange[];
/** What {@link planReplacementChanges} plans over: one matched clean-text span. */
type PlanReplacementChangesOptions = {
    /** The matched clean text. */
    source: string;
    replacement: string;
    /** The note references' markers lying wholly inside the match, relative to it. */
    noteReferences: readonly NoteReferenceSpan[];
    /**
     * Whether the replacement may remove references and write new markers, as
     * a comparison does: each reference is then one unit like a field result,
     * and the changes are planned over the match whole.
     */
    editsReferences: boolean;
    /** The block's field results, relative to the match. */
    fields: readonly AtomicTextSpan[];
    /** The changes from one piece of the match to its replacement, before widening. */
    planChanges: PlanChanges;
    /**
     * Another plan of the same replacement whose untouched fields the changes
     * must leave untouched too (see {@link keepAtomicSpans}).
     */
    keepFieldsOf?: PlanChanges;
};
/**
 * A replacement's changes over its matched span, as either engine writes
 * them: planned piece by piece between the note references the replacement
 * keeps, widened so none cuts into a field result, and, given `keepFieldsOf`,
 * cut around every field that plan keeps. `null` when the replacement neither
 * keeps the references nor may edit them, or the changes do not produce the
 * replacement.
 */
export declare const planReplacementChanges: ({ source, replacement, noteReferences, editsReferences, fields, planChanges, keepFieldsOf, }: PlanReplacementChangesOptions) => TextChange[] | null;
/**
 * `changes` cut around every tab and line break a change's text repeats from
 * its source in place, so each stays standing and only the text between them
 * changes, piece for piece. Changes that add, remove or reorder separators
 * retain their original range for the editor to write as inline elements.
 */
export declare const cutAroundRepeatedSeparators: (source: string, changes: readonly TextChange[]) => TextChange[];
export {};
