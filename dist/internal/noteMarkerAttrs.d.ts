import type { Node as PMNode } from "prosemirror-model";
import type { NoteMarkerAttrs } from "../prosemirror/schema/nodes.js";
import { type ReadProseMirrorAttrsResult } from "./prosemirrorAttrBoundary.js";
export declare const readNoteMarkerAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<NoteMarkerAttrs>;
export declare const expectNoteMarkerAttrs: (node: PMNode) => NoteMarkerAttrs;
