/**
 * `word/fontTable.xml`: every font a document declares, and what it declares.
 *
 * The part is copied byte for byte by a repack, so nothing here runs on an
 * ordinary save. It runs on the paths that rebuild a package from the model —
 * a package folio authors, a style set carried into a new document, and the
 * survival census's part leg — and on those paths whatever this reader drops
 * is gone. So the walk goes through the shared child dispatcher: the handler
 * map is total over the children `CT_Font` declares, and anything else lands
 * in the ordered sink beside the font's own fields.
 */
import type { FontTable } from "../types/document.js";
export declare const parseFontTable: (xml: string | null | undefined) => FontTable | undefined;
