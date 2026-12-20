/**
 * A header or footer goes with the last section reference to it. Resolving
 * the section change that added or removed a reference can leave a part the
 * opened package referenced with no section naming it, as rejecting a
 * comparison's imported header does; a save then drops it. A part the
 * opened package held without a reference, or one the session added and has
 * not referenced yet, is content, not a resolution's leftover, and stays.
 */
import type { Document } from "../types/document.js";
/**
 * The headers and footers a section of `source` names, now or in a pending
 * change of its references.
 */
export declare const referencedHeaderFooters: (source: Document) => ReadonlySet<string>;
/**
 * The `header:<rId>` and `footer:<rId>` keys of the parts `document` holds
 * that the opened package referenced (`referencedAtOpen`, from
 * {@link referencedHeaderFooters}) and no section names any more: the parts a
 * resolution retired.
 */
export declare const retiredHeaderFooters: (document: Document, referencedAtOpen: ReadonlySet<string>) => ReadonlySet<string>;
/**
 * The document without the headers and footers the opened package
 * referenced (`referencedAtOpen`, from {@link referencedHeaderFooters}) that
 * no section names any more, and the comment threads anchored only in them.
 */
export declare const withoutUnreferencedHeaderFooters: (document: Document, referencedAtOpen: ReadonlySet<string>) => Document;
