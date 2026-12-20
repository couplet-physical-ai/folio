import type { DocumentBody, HeaderFooter } from "../types/document.js";
/** The codes this normalisation is reported under, owned here, not at the caller. */
export declare const DANGLING_HEADER_REFERENCE_WARNING: "dangling-header-reference";
export declare const DANGLING_FOOTER_REFERENCE_WARNING: "dangling-footer-reference";
type NormalizeHeaderFooterReferencesInput = {
    documentBody: DocumentBody;
    headers?: Map<string, HeaderFooter>;
    footers?: Map<string, HeaderFooter>;
};
type NormalizeHeaderFooterReferencesResult = {
    removedDanglingHeaderReferences: number;
    removedDanglingFooterReferences: number;
};
export declare const normalizeHeaderFooterReferences: ({ documentBody, headers, footers, }: NormalizeHeaderFooterReferencesInput) => NormalizeHeaderFooterReferencesResult;
type AssignHeaderFooterRolesInput = {
    documentBody: DocumentBody;
    headers?: Map<string, HeaderFooter>;
    footers?: Map<string, HeaderFooter>;
};
/**
 * Give each header and footer part the role a section reference states for
 * it.
 *
 * A part says nothing about which pages it serves: the `w:type` of the
 * `w:headerReference` / `w:footerReference` naming it does (ECMA-376 Part 1
 * §17.10.5, `ST_HdrFtr`). The parts are read from the document's
 * relationships, before any section is consulted, so each is read as a
 * default part and takes its role here, from the first section that
 * references it. A part no section references stays default; one several
 * sections reference in different roles keeps the first, and a reader that
 * needs every role reads the section references themselves.
 */
export declare const assignHeaderFooterRoles: ({ documentBody, headers, footers, }: AssignHeaderFooterRolesInput) => void;
export {};
