/**
 * SDT Extension — inline content control node (Structured Document Tag)
 *
 * Represents OOXML inline SDTs as an inline node wrapping text content.
 * Supports: richText, plainText, date, dropdown, comboBox, checkbox.
 */
import type { NodeExtension } from "../types.js";
/** The editor's node for an inline `w:sdt`. */
export declare const INLINE_CONTENT_CONTROL_NODE_NAME = "sdt";
export declare const SdtExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
