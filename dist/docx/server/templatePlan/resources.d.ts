/**
 * What the stories of a package point at outside their own markup: the
 * relationships of the main document and of the note parts, the media those
 * name, and a fingerprint for an object that travels whole.
 */
import { Result } from "better-result";
import type { RelationshipMap } from "../../../types/document.js";
import { type XmlElement } from "../../xmlParser.js";
import type { AnalyzedDocument } from "./blocks.js";
import { TemplatePlanError } from "./types.js";
/** The part a piece of content was read from. */
export type StoryOrigin = "document" | "footnotes" | "endnotes";
export declare const STORY_ORIGINS: readonly StoryOrigin[];
export type StoryResources = {
    relationships: Record<StoryOrigin, RelationshipMap>;
    /**
     * The package path a relationship of `origin` targets. A target that is
     * percent-encoded or spelled in another case than its entry still resolves.
     */
    resolveTarget: (origin: StoryOrigin, target: string) => string;
    /** SHA-256 of every picture and embedded object the stories embed, by
     *  package path. */
    mediaDigests: ReadonlyMap<string, string>;
    /** The bytes of those parts, by package path. */
    media: ReadonlyMap<string, Uint8Array>;
    /** The relationship type each of those parts is reached by. */
    mediaTypes: ReadonlyMap<string, string>;
};
/** Read the relationships and embedded pictures of a package's stories. */
export declare const readStoryResources: (analyzed: AnalyzedDocument) => Promise<Result<StoryResources, TemplatePlanError>>;
/** The relationship ids an element and its descendants name, in document order. */
export declare const relationshipIdsOf: (element: XmlElement) => string[];
export declare const objectFingerprint: (element: XmlElement) => string;
/**
 * What an object's relationships lead to, as strings two packages can be
 * compared by: a picture by the digest of its bytes, an external target by
 * its address.
 */
export declare const objectTargets: (element: XmlElement, origin: StoryOrigin, resources: StoryResources) => string[];
