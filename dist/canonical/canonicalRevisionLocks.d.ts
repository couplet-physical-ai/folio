/** Source-model lock decisions shared by body and secondary-story review. */
import type { LockedControlViolation } from "@stll/docx-core/model";
import { type OpStory, type RevisionDecision } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
import { type CanonicalAdmission } from "./canonicalLockGuard.js";
type CanonicalRevisionLocksOptions = {
    document: Document;
    story: OpStory;
    groups: readonly (readonly number[])[];
    decision: RevisionDecision;
    admission: CanonicalAdmission;
};
export declare const canonicalRevisionLocks: ({ document, story, groups, decision, admission, }: CanonicalRevisionLocksOptions) => {
    held: {
        ids: readonly number[];
        violation: LockedControlViolation;
    }[];
    unlocked: (readonly number[])[];
};
export {};
