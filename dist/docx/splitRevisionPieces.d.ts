import { type SplitResolutionPiece } from "./reviewResolutionProvenance.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * The pieces of changes and wrappers the serializer wrote as several
 * elements around a lifted link, by the record each was read into. The
 * paragraph parser puts them back together once a paragraph is read.
 */
export declare const splitPieces: WeakMap<object, SplitResolutionPiece>;
/** Record that `record` was read from `node`, a piece of a split element. */
export declare const tagSplitPiece: (node: XmlElement, record: object) => void;
