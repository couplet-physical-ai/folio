/**
 * Embedded-font extraction.
 *
 * Turns the obfuscated `word/fonts/*.odttf` binaries a `.docx` carries into
 * de-obfuscated OpenType/TrueType faces the renderer can register as
 * `@font-face`s, so documents whose fonts are embedded (rather than installed)
 * render in their authored fonts instead of a fallback.
 *
 * The core is pure and framework-free: {@link getEmbeddedFontFaces} works over
 * already-unzipped package parts; {@link extractEmbeddedFonts} is the buffer
 * convenience that unzips first. Neither touches the DOM. Round-trip
 * preservation is unaffected: the serializer copies `word/fonts/*` and
 * `fontTable.xml` from the original ZIP untouched, so this is a read-only view.
 *
 * Ported from eigenpal/docx-editor (see NOTICE.md).
 */
/**
 * Build the per-document scoped family name an embedded face registers
 * under. `docNonce` is fresh per document load (see {@link getEmbeddedFontFaces}),
 * so the same original name in two different documents (or two loads of the
 * same document) never collides.
 */
export declare function scopeEmbeddedFontFamily(docNonce: string, originalFamily: string): string;
/** A single de-obfuscated embedded font face, ready to register as `@font-face`. */
export type EmbeddedFont = {
    /**
     * Family name to register the face under (`@font-face`/`FontFace`).
     * Always a per-document SCOPED name (see {@link scopeEmbeddedFontFamily}) —
     * never the raw `w:font w:name` from the DOCX. Use `originalFamily` (and
     * {@link buildEmbeddedFontFamilyMap}) to resolve document runs, which
     * still reference the font by its original DOCX name, to this family.
     */
    family: string;
    /** Original Word font name (`w:font w:name`), before scoping. */
    originalFamily: string;
    /** CSS `font-style` the face maps to (`embed*Italic` → `italic`). */
    style: "normal" | "italic";
    /**
     * CSS `font-weight` the face registers under: `700` for an `embedBold*`
     * slot, unless the face itself is a regular one (see
     * {@link getEmbeddedFontFaces}), which registers as `400`.
     */
    weight: 400 | 700;
    /** De-obfuscated OpenType/TrueType bytes (backed by a fresh, non-shared buffer). */
    bytes: Uint8Array<ArrayBuffer>;
    /** Whether the source face was subsetted (`w:subsetted`). */
    subsetted: boolean;
};
/** Already-unzipped package parts the pure extractor needs. */
export type EmbeddedFontParts = {
    /** Raw `word/fontTable.xml`. */
    fontTableXml: string | null | undefined;
    /** Raw `word/_rels/fontTable.xml.rels`. */
    fontTableRelsXml: string | null | undefined;
    /** Unzipped font binaries keyed by package path (e.g. `word/fonts/font1.odttf`). */
    fonts: ReadonlyMap<string, ArrayBuffer>;
};
/**
 * Resolve and de-obfuscate every embedded font face declared in a font table.
 * Pure and DOM-free. Faces whose relationship or binary is missing are skipped,
 * so the result only contains faces that produced usable bytes.
 *
 * An `embedBold*` slot can hold a regular face. Registered as `700`, it would
 * stop the renderer from emboldening bold runs, which would then paint
 * regular. Such a face registers as `400` instead, so bold is synthesized from
 * it, and is left out when the regular slot of the same style already holds
 * a face.
 *
 * `docNonce` scopes every face's registered family to one document load (see
 * {@link scopeEmbeddedFontFamily}); defaults to a fresh random id so callers
 * that don't care about a specific value still get per-call isolation. Pass
 * an explicit value for deterministic tests.
 */
export declare function getEmbeddedFontFaces(parts: EmbeddedFontParts, docNonce?: string): EmbeddedFont[];
/**
 * Build the original DOCX font name → scoped registered family map for a set
 * of resolved embedded faces. Callers thread this into font resolution (see
 * the editor-owned layout session) so the document's own
 * runs — which still carry the original name — keep resolving to the scoped
 * face that was actually registered on `document.fonts`.
 */
export declare function buildEmbeddedFontFamilyMap(faces: readonly EmbeddedFont[]): Map<string, string>;
/**
 * Extract every embedded font face from a raw `.docx` buffer. Unzips the
 * package, then resolves + de-obfuscates the faces via
 * {@link getEmbeddedFontFaces}. Returns an empty list for documents with no
 * embedded fonts. See {@link getEmbeddedFontFaces} for `docNonce`.
 */
export declare function extractEmbeddedFonts(buffer: ArrayBuffer, docNonce?: string): Promise<EmbeddedFont[]>;
