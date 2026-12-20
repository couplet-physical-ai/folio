/**
 * The content-control lock rule (`@stll/docx-core/model`'s
 * `lockedControlViolation`) on a ProseMirror document: the locked controls a
 * document holds, as spans on its position scale, and what a transform did to
 * them.
 */
import type { Node as ProseMirrorNode } from "prosemirror-model";
import type { Transform } from "prosemirror-transform";
import { type LockedControlSpan, type LockedControlTouch, type LockedControlViolation } from "@stll/docx-core/model";
export declare const lockedControlSpans: (doc: ProseMirrorNode) => readonly LockedControlSpan[];
/** What the locks of `doc` say about `touches`: `null` when they permit them all. */
export declare const lockedControlViolationIn: (doc: ProseMirrorNode, touches: readonly LockedControlTouch[]) => LockedControlViolation | null;
/**
 * What the locks of `transform`'s starting document say about its result: a
 * control whose content is locked must come through with the same content,
 * and one locked against removal must come through at all. Read from the
 * result rather than the steps, so it holds for any step a command takes.
 */
export declare const lockedControlViolationOfTransform: (transform: Transform) => LockedControlViolation | null;
