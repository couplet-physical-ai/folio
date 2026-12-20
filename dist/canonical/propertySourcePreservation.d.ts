import { type OpStory } from "@stll/docx-core/ops";
import type { BlockContent, Document, Paragraph } from "../types/document.js";
/**
 * Carry private paragraph source captures across immutable story operations.
 * A paragraph a reader kept is never written: one whose facts change is
 * replaced by a new paragraph carrying them, so the result is `target` or a
 * new document.
 */
export type PreservePropertySourcesOptions = {
    target: Document;
    source: Document;
    stories?: readonly OpStory[];
    indentation?: "derive" | "restore";
};
/**
 * {@link preservePropertySources} walking every paragraph of every story:
 * the reference the changed-block version must equal.
 */
export declare const preservePropertySourcesWholeStories: ({ target, source, stories, indentation, }: PreservePropertySourcesOptions) => Document;
/**
 * Carry each source paragraph's captures onto the target paragraph that
 * carries its id. A block the target kept from the source is the same
 * object, and every paragraph in it is the paragraph it was, so only the
 * paragraphs between a story's kept prefix and suffix are matched: a
 * paragraph id is unique in a document, so the one an original in that run
 * carries is found in the target's run or nowhere. An original without an id
 * there is matched by its place in the whole story, as the whole walk does;
 * one without an id outside the run is the paragraph it was and keeps its
 * captures, where the whole walk could pair it by place with another
 * paragraph once the run changed how many paragraphs there are. A session
 * gives every paragraph an id, so its edits meet only the first case.
 */
export declare const preservePropertySources: ({ target, source, stories, indentation, }: PreservePropertySourcesOptions) => Document;
/**
 * The copies that carry, onto each paragraph among `blocks` with an id, the
 * sources of the paragraph `owners` last recorded for that id.
 */
export declare const ownedSourceCopies: (owners: ReadonlyMap<string, Paragraph>, blocks: readonly BlockContent[]) => Map<Paragraph, Paragraph>;
type PreserveOwnedSourcesOptions = {
    owners: ReadonlyMap<string, Paragraph>;
    previous: Document;
    target: Document;
};
export declare const preserveOwnedSources: ({ owners, previous, target, }: PreserveOwnedSourcesOptions) => {
    document: Document;
    remembered: readonly BlockContent[];
};
export {};
