import type { BlockContent, DocumentBody } from "../types/document.js";
import { type SerializedPart } from "./selectiveXmlPatch.js";
import { type XmlElement } from "./xmlParser.js";
/**
 * What the part a fragment is replayed into already declares where the
 * fragment goes: its in-scope namespace bindings and the namespaces its
 * markup compatibility already ignores, by URI, as each declaration resolves.
 */
export type ReplayDestination = {
    readonly bindings: ReadonlyMap<string, string>;
    readonly ignorableUris: ReadonlySet<string>;
};
/** The {@link ReplayDestination} of the content of `element`. */
export declare const replayDestinationOf: (...elements: readonly XmlElement[]) => ReplayDestination;
type MaterializeReplayFragmentOptions = {
    xml: string;
    element: XmlElement;
    sourceNamespace: string;
    generatedRoot?: XmlElement;
    validation?: ReplayFragmentValidation | undefined;
    /**
     * Where the fragment goes. A declaration the destination already makes, or
     * one for a prefix the fragment does not use, is left off it.
     */
    destination?: ReplayDestination | undefined;
};
declare const validationToken: unique symbol;
export type ReplayFragmentValidation = {
    readonly [validationToken]: true;
};
/** Validation shared by both replay passes of a single save. */
export declare const createReplayFragmentValidation: () => ReplayFragmentValidation;
/** Keep the authored order of markup compatibility prefixes. */
export declare const replayIgnorablePrefixes: (value: string) => string[];
/** Bind a replay fragment once, retaining existing local declarations and compatibility tokens. */
export declare const materializeReplayFragment: ({ xml, element, sourceNamespace, generatedRoot, validation, destination, }: MaterializeReplayFragmentOptions) => string | null;
type StoryBlockReplayOptions = {
    sourceXml: string;
    baselineContent: readonly BlockContent[];
    currentContent: readonly BlockContent[];
    serializedXml: string;
    ignoredChild?: string;
};
export declare const buildStoryBlockReplay: (options: StoryBlockReplayOptions) => string | null;
/** Validate source/model correspondence before replaying an unchanged complete part. */
export declare const canReplayDocumentSource: (sourceXml: string, baseline: DocumentBody) => boolean;
type DocumentBlockReplayOptions = {
    sourceXml: string;
    serializedXml: string;
    baseline: DocumentBody;
    current: DocumentBody;
    validation?: ReplayFragmentValidation | undefined;
};
/**
 * Replay body blocks and modeled document metadata inside the authored part
 * shell. The generated part is read once; the source part once per baseline.
 *
 * The answer carries the replayed body blocks when those are all it changed.
 * It carries none when the replay also rewrote the section properties, the
 * background or a self-closing body, which are not children of the body.
 */
export declare const buildDocumentBlockReplay: ({ sourceXml, serializedXml, baseline, current, validation, }: DocumentBlockReplayOptions) => SerializedPart | null;
export {};
