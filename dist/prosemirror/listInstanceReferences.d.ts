/**
 * The numbering references a ProseMirror document makes, read with the
 * rendering each one resolved to. {@link completeListNumbering} defines from
 * these the instances a list command minted and the package does not have yet.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { NumberingDefinitions } from "../types/document.js";
/** The instances one paragraph names, live or as a tracked change's previous state. */
export declare const paragraphListReferences: (node: PMNode) => number[];
/**
 * `definitions` plus every instance `doc` references and only its paragraphs
 * define: what the package's numbering part has to hold for `doc` to save.
 */
export declare const completeNumberingForDoc: (definitions: NumberingDefinitions | undefined, doc: PMNode) => NumberingDefinitions | undefined;
