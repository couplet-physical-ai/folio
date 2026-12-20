/**
 * Content placed into a part of the package other than the one it was read
 * from, with every relationship it names re-homed into the part it lands in.
 *
 * A picture's `r:embed`, a link's `r:id`, a drawing's or an embedded object's
 * kept markup, and kept block markup name relationships of the part that holds
 * them: the main document's for the body (and a text box in it), a header's or
 * a footer's own, and the notes' and comments' parts' own. The same id names
 * something else in another part, or nothing. So content moved or copied from
 * one part into another names, in the part it lands in, an id that names there
 * what it named where it was read: the id itself where the destination already
 * holds it for the same target, another id the destination holds for that
 * target, or otherwise a fresh id the destination is given for it. The content
 * is rewritten to those ids, and one package-resources operation gives the
 * destination the relationships it lacked, which the save writes and the
 * operation's inverse takes back.
 */
import { type OpStory, type SetPackageResourcesOp } from "@stll/docx-core/ops";
import type { Document } from "../types/document.js";
/** The comments part, which holds every comment's content. */
export declare const COMMENTS_PART = "comments";
/**
 * Where content is read from or placed: a story, or the comments part. Each
 * names the part whose relationships the content's ids resolve in.
 */
export type RelationshipStory = OpStory | typeof COMMENTS_PART;
/** Whether content read from `one` names its relationships as `other` does. */
export declare const sharesRelationships: (one: RelationshipStory, other: RelationshipStory) => boolean;
export type RelationshipRehomer = {
    /**
     * A copy of `content` read from `from`'s part, naming in `to`'s part what
     * it named there; `content` itself where the two parts are one.
     */
    rehome: <Content>(content: Content, placement: {
        from: RelationshipStory;
        to: RelationshipStory;
    }) => Content;
    /**
     * The operation giving each destination part the relationships the
     * re-homed content names that it lacked; undefined when none was added.
     */
    resourcesOp: () => SetPackageResourcesOp | undefined;
};
/** Re-homes content placed into the parts of `document`. */
export declare const createRelationshipRehomer: (document: Document) => RelationshipRehomer;
