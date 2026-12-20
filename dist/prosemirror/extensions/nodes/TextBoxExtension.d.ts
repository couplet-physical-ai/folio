/**
 * TextBox Extension — editable text box node
 *
 * An isolating block node that contains paragraphs (and tables).
 * Rendered as a positioned container with optional fill, outline, and margins.
 * Supports inline and floating positioning.
 */
import type { TextBoxAttrs as SchemaTextBoxAttrs } from "../../schema/nodes.js";
import type { NodeExtension } from "../types.js";
export type TextBoxAttrs = SchemaTextBoxAttrs;
export declare function parseTextBoxWordArt(raw: string): TextBoxAttrs["wordArt"];
export declare const TextBoxExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
