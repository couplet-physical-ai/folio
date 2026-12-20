/**
 * The one reader for a paragraph property set (`w:pPr`).
 *
 * Four owners produce the element — a paragraph, the `CT_PPrGeneral` a style
 * carries, a numbering level's, and the `CT_PPrBase` snapshot inside
 * `w:pPrChange` — and the writer they share is
 * `serializeParagraphPropertySet`. The reader lives here rather than beside
 * one of them because `paragraphParser` and `numberingParser` already depend
 * on each other: a reader inside either is one the other cannot import, and a
 * numbering level kept a third private copy — indent and tabs, no sink — for
 * exactly that reason. Nothing in this module imports either of them, so both
 * import it.
 */
import type { ParagraphFormatting, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Read `w:pPr` into {@link ParagraphFormatting}, every declared child carrying
 * a decision.
 *
 * One reader serves all four owners of the set — a paragraph's own properties,
 * the `CT_PPrGeneral` a style carries, a numbering level's, and the
 * `CT_PPrBase` snapshot inside `w:pPrChange` — so a property is read the same
 * way wherever it was authored, and the handler map is total over the content
 * model rather than over whichever names a `switch` happened to list.
 *
 * Three children belong to other readers and are neither modelled nor captured
 * here, because capturing one as well would write it twice: `w:sectPr` is read
 * by the section parser off the paragraph, `w:pPrChange` by the
 * property-change parser, and `w:rPr` is the paragraph mark's own property
 * set, read below off the element for the same reason a run's is read off the
 * run.
 */
export declare function parseParagraphProperties(pPr: XmlElement | null, theme: DeepReadonly<Theme> | null): ParagraphFormatting | undefined;
