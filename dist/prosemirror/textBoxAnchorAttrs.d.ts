import type { Node as PMNode } from "prosemirror-model";
import type { ReadProseMirrorAttrsResult } from "./attrs/index.js";
import type { TextBoxAnchorAttrs } from "./schema/nodes.js";
export declare const readTextBoxAnchorAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<TextBoxAnchorAttrs>;
export declare const expectTextBoxAnchorAttrs: (node: PMNode) => TextBoxAnchorAttrs;
