/**
 * BlockSdt Extension — block-level content control node.
 *
 * Mirrors OOXML's block `w:sdt` wrapping paragraphs/tables. `isolating: true`
 * keeps user edits scoped to the control (a backspace at the start of an
 * inner paragraph cannot merge through the boundary into a sibling), and
 * `defining: true` preserves the wrapper across split/lift.
 *
 * Attributes:
 * - `sdtType` / `alias` / `tag` / `lock` / `placeholder` /
 *   `showingPlaceholder` / `dateFormat` / `listItems` / `checked` — modeled
 *   projection of `w:sdtPr`; drives addressing and widget UX.
 * - `_preserved` — the `w:sdtPr` children folio does not model, at their
 *   schema ordinal, so `w:dataBinding`, `w15:repeatingSection` and the
 *   control-kind element round-trip without being enumerated here.
 * - `rawEndPropertiesXml` — the verbatim `<w:sdtEndPr>`.
 */
import type { NodeExtension } from "../types.js";
export declare const BlockSdtExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
