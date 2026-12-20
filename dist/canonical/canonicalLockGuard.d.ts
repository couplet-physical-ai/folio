import { type ContentControlLock, type LockedControlViolation } from "@stll/docx-core/model";
import type { Document } from "../types/document.js";
/** A revision wrapper a control stands inside, outermost first. */
type StandingRevision = {
    kind: string;
    id: number;
};
type Control = {
    lock: ContentControlLock | undefined;
    signature: string;
    /** The revisions around the control: resolving one changes what it holds. */
    standing: readonly StandingRevision[];
};
/**
 * Every content control in the document, keyed by its story and `w:id`, or by
 * its order among the controls without one.
 */
export declare const controlsOf: (document: Document) => Map<string, Control>;
/**
 * The same map read from the whole document in one walk, with no reuse: the
 * reference the block reads above must equal.
 */
export declare const controlsOfWholeDocument: (document: Document) => Map<string, Control>;
/** Only locks present in the source can hold a resolution. */
export declare const hasLockedControls: (document: Document) => boolean;
/**
 * How a change is admitted against content-control locks.
 *
 * - `edit`: judged on its result; the locks hold.
 * - `restage`: rebuilds a pending suggestion recorded before the save. No new
 *   edit, so a lock that arrived since does not refuse it, while resolving
 *   the suggestion stays under the lock.
 * - `comparison`: writes and resolves the differences two documents already
 *   hold. The locks guard editing a document, not reporting how it differs,
 *   so they hold none of a comparison's changes.
 */
export declare const CANONICAL_ADMISSION: {
    readonly edit: "edit";
    readonly restage: "restage";
    readonly comparison: "comparison";
};
export type CanonicalAdmission = (typeof CANONICAL_ADMISSION)[keyof typeof CANONICAL_ADMISSION];
/** Whether content-control locks hold a change admitted as `admission`: the one predicate every lock check asks. */
export declare const contentControlLocksHold: (admission: CanonicalAdmission) => boolean;
type LockViolationOptions = {
    before: Document;
    after: Document;
    admission: CanonicalAdmission;
};
/**
 * What a change from `before` to `after` does to a locked content control,
 * judged on the result rather than the steps that produced it, so every path
 * into the session meets the same rule. A tracked change is judged as it
 * stands and once accepted: a pending deletion of a control's text edits it,
 * and one of the control removes it, when accepted. A change the locks do not
 * hold (`contentControlLocksHold`) violates none.
 */
export declare const lockViolationBetween: ({ before, after, admission, }: LockViolationOptions) => LockedControlViolation | null;
export {};
