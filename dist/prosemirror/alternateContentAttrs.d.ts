import type { Node as PMNode } from "prosemirror-model";
import type { ShapeAlternateContent } from "../types/content.js";
import type { AlternateContentAttrs } from "./schema/nodes.js";
/** Attach a captured `mc:AlternateContent` to a freshly projected node. */
export declare const withAlternateContent: (node: PMNode, xml: string | undefined, source?: ShapeAlternateContent) => PMNode;
export declare const editedAlternateContent: (node: PMNode, captured: AlternateContentAttrs | undefined) => AlternateContentAttrs | undefined;
/** The captured element, while the node is still the one it was attached to. */
export declare const unchangedAlternateContentXml: (node: PMNode, captured: AlternateContentAttrs | undefined) => string | undefined;
