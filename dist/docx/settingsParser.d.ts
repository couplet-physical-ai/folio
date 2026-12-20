/**
 * settings.xml parser
 *
 * Extracts document-wide settings the layout pipeline consumes at render
 * time. We deliberately read only the handful of settings that affect
 * layout, including the line-breaking compatibility controls Folio supports;
 * the rest of settings.xml is preserved opaquely by the rezip step.
 *
 * See ECMA-376 §17.15 for the full settings part.
 */
import type { DocumentSettings } from "../types/document.js";
export { DEFAULT_TAB_STOP_TWIPS } from "@stll/docx-core/model";
export declare function parseSettings(xml: string | null): DocumentSettings;
