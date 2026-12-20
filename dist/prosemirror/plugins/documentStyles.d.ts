/**
 * documentStyles plugin — makes the document's StyleResolver reachable from
 * ProseMirror commands.
 *
 * Styles otherwise flow one way (Document → PM) at load time: `toProseDoc`
 * bakes resolved formatting into nodes and discards the resolver. Some
 * commands need the live style table though — the Enter handler looks up a
 * paragraph style's `w:next` to switch to body text after a heading. This
 * plugin parks the resolver in plugin state so those commands can read it
 * via `getDocumentStyleResolver(state)`.
 *
 * The host (HiddenProseMirror / HiddenHeaderFooterPMs) passes the same
 * styles it hands to `toProseDoc` and adds this plugin when creating the
 * EditorState. When absent, style-aware commands fall back to their
 * style-agnostic behavior.
 */
import { type EditorState, Plugin } from "prosemirror-state";
import type { StyleDefinitions } from "../../types/document.js";
import { StyleResolver } from "../styles/styleResolver.js";
export { documentStylesKey, getDocumentStyleResolver, getDocumentStyleDefinitions, getDocumentBuiltInStyles, } from "./documentStyleState.js";
import type { DeepReadonly } from "../../types/documentModel.js";
type DocumentStylesInput = DeepReadonly<StyleDefinitions> | StyleResolver | null | undefined;
/** Canonical projections own formatting; expose the resolver without PM repair transactions. */
export declare const createDocumentStyleContextPlugin: (styles: DocumentStylesInput) => Plugin;
/**
 * Create the plugin holding a StyleResolver for the document's `styles` for
 * the lifetime of the EditorState. The resolver is fixed per document load;
 * loading a new document recreates the state (and thus this plugin) with a
 * fresh resolver. Accepts a pre-built resolver too, for callers that already
 * have one.
 */
export declare function createDocumentStylesPlugin(styles: DeepReadonly<StyleDefinitions> | StyleResolver | null | undefined): Plugin;
/** Reconfigure so ProseMirror replaces the keyed plugin's resolver state. */
export declare const withDocumentStyles: (state: EditorState, styles: DeepReadonly<StyleDefinitions> | StyleResolver | null | undefined) => EditorState;
