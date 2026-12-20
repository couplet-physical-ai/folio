/**
 * Reply-range marker synthesis for serialization.
 *
 * Word anchors every comment — including a REPLY — with
 * `commentRangeStart` / `commentRangeEnd` markers plus a
 * `commentReference` run in `document.xml`. A reply shares its parent
 * thread's text, so a freshly created reply (see {@link replyToComment})
 * has no markers of its own yet. Before serialization we walk the
 * comment-bearing surfaces and, for each reply that lacks its own
 * markers, duplicate the parent's markers — range start, range end and
 * reference — next to the parent's, so the reply gets an identical anchor
 * and its mark is painted where the parent's is.
 *
 * This is the save-time counterpart to `normalizeCommentReferences`
 * (parse time): it produces BALANCED ranges referencing valid comment
 * ids, so a later parse+normalize leaves them intact rather than
 * re-anchoring them. Idempotent — a reply that already has a marker
 * (parsed from a Word thread, or synthesized on a prior save) is skipped.
 *
 * Approach adapted from `injectReplyRangeMarkers` in
 * eigenpal/docx-editor (Apache-2.0).
 */
import type { Document } from "../types/document.js";
/**
 * Synthesize reply range markers into a document model in place, so every
 * reply comment picks up its parent's anchor before `document.xml` is
 * serialized. Idempotent and safe to call on both save paths. Returns the
 * number of markers injected.
 */
export declare const applyReplyThreadMarkers: (doc: Document) => number;
/**
 * Whether the model holds a reply comment that has no anchor of its own yet —
 * i.e. one that still needs {@link applyReplyThreadMarkers} to run. The
 * selective-save path uses this to bail to a full repack, which is the path
 * that owns marker synthesis (selective only patches individually-changed
 * paragraphs, so it cannot add a reply's markers to the parent's paragraph).
 */
export declare const hasUnsynthesizedReplyRanges: (doc: Document) => boolean;
