/**
 * The intents and operations of one edit with the content they place
 * re-homed into the part it lands in (`storyRelationshipRehoming`): a move
 * from one story into another, and content its caller read from another
 * story than the one it is placed into.
 */
import { type DocumentOp, type EditorIntent } from "@stll/docx-core/ops";
import { type RelationshipRehomer, type RelationshipStory } from "../docx/storyRelationshipRehoming.js";
/**
 * `intent` with the content it places re-homed: a move's from the story it
 * moves out of, and any other placement's from `contentStory`, the story its
 * content was read from (the one it is placed into when absent).
 */
export declare const rehomedIntent: (rehomer: RelationshipRehomer, intent: EditorIntent, contentStory: RelationshipStory | undefined) => EditorIntent;
/**
 * `op` with the content it places re-homed from `contentStory`, the story
 * every relationship id in that content was read from. What an operation
 * expects to find stays as the story it acts on holds it.
 */
export declare const rehomedOp: (rehomer: RelationshipRehomer, op: DocumentOp, contentStory: RelationshipStory) => DocumentOp;
