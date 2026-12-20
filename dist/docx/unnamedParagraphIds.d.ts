/**
 * The id a paragraph the package names none for takes in the editor, carried
 * from the parser past the model.
 *
 * `ensureParaIds` writes an id into every story paragraph a package names
 * none for, keyed on the package itself, and a canonical session opens the
 * package it writes. The legacy editor opens the package as it is: its model
 * keeps holding no id there, so a save writes none, while the editor's
 * paragraph takes the id `ensureParaIds` writes. Either engine, opening the
 * same bytes, so shows the same block ids. See `packageUnnamedParagraphIds`
 * for the marking.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { Paragraph } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Mark the element holding an unnamed paragraph's place, its `w:p` or the
 * cell whose implied paragraph it is, with the paragraph's id.
 */
export declare const markSlotParagraphId: (element: XmlElement, id: string) => void;
/**
 * Hand a parsed paragraph the id its place in the package gives it: `element`
 * is its `w:p`, or the cell whose implied paragraph it is.
 */
export declare const readUnnamedParagraphId: (paragraph: Paragraph, element: XmlElement) => void;
/** Carry a paragraph's positional id to its copy. */
export declare const copyPositionalParagraphId: (target: Paragraph, source: Paragraph) => void;
/** Link an editor paragraph to the positional id of the paragraph it shows. */
export declare const linkProsePositionalParagraphId: (node: PMNode, paragraph: Paragraph) => void;
/** Carry an editor paragraph's positional id across a node rebuild. */
export declare const copyProsePositionalParagraphId: (target: PMNode, source: PMNode) => void;
/** The id the package's position gives an editor paragraph, if it names none. */
export declare const prosePositionalParagraphId: (node: PMNode) => string | undefined;
