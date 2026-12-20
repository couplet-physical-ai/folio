/**
 * VML image parser — legacy `w:pict` inline pictures.
 *
 * Older Word documents (and some exporters) embed inline pictures such as
 * header logos as VML instead of DrawingML:
 *
 *   <w:r><w:pict>
 *     <v:shape id="Picture 1" type="#_x0000_t75" style="width:120pt;height:40pt">
 *       <v:imagedata r:id="rId7" o:title="logo"/>
 *     </v:shape>
 *   </w:pict></w:r>
 *
 * The run parser used to drop `w:pict` entirely, so these pictures never
 * rendered. This resolves `<v:imagedata r:id>` to the same media part a
 * DrawingML image uses and produces the identical `DrawingContent` / `Image`
 * node, so the rest of the pipeline (ProseMirror conversion, layout, painter)
 * renders it through the existing inline-image path.
 *
 * The original VML is preserved verbatim on the returned drawing's `rawXml`:
 * the serializer has no VML synthesis path (it only emits DrawingML), so
 * without this a `w:pict` would round-trip as a `<w:drawing>`. Emitting the
 * captured XML keeps save byte-for-byte for these runs.
 *
 * A watermark `watermarkParser` claimed is detached from its hosting
 * paragraph, so modelling it here as well would paint it twice; the
 * `isWatermarkShape` guard below keeps this reader off that shape. It does not
 * decide whether the markup survives: what nothing claims is preserved
 * verbatim by `shouldPreserveRawVmlPict`.
 *
 * Ported from eigenpal/docx-editor `vmlImageParser.ts`.
 */
import type { DrawingContent, MediaFile, RelationshipMap } from "../types/document.js";
import type { PreviewLedger } from "./previewBudget.js";
import { type XmlElement } from "./xmlParser.js";
export type VmlTextBoxParts = {
    shape: XmlElement;
    textBox: XmlElement;
    content: XmlElement;
};
/**
 * The text box a `w:pict` draws, when the text-box enrichment rebuilds it as
 * an editable shape: a sized VML shape holding a `v:textbox` with its
 * `w:txbxContent`. A text box without one of those is kept verbatim by the
 * run parser instead, so the two owners never both or neither claim it.
 */
export declare const vmlTextBoxParts: (pictElement: XmlElement) => VmlTextBoxParts | null;
/**
 * Whether a `w:pict` that resolved to no image must still be kept verbatim.
 *
 * VML has no serializer of its own, so an unresolved `w:pict` is only ever
 * preserved or lost. One owner is excluded: a text box the text-box
 * enrichment pass rebuilds as an editable shape ({@link vmlTextBoxParts}),
 * which preserving here as well would emit twice. Any other text box is
 * kept here, since nothing else would keep it.
 *
 * A watermark shape is not a second exclusion. Declining for one was a guess
 * about another module, and `watermarkParser` claims by a far narrower rule
 * than `isWatermarkShape` states: a direct `v:shape` child of a `w:pict`,
 * carrying a non-empty `v:textpath` or a `v:imagedata`, alone in its paragraph,
 * in a header. A `v:oval`, a shape nested in a `v:group`, a shape sharing its
 * paragraph with text, and every `w:pict` in a footer or in the body fall
 * outside it, so their artwork was declined here and claimed by no one. The
 * watermark owner removes its own artwork from the model instead, by emptying
 * the paragraph it detached, so this predicate need not guess who claimed what.
 */
export declare function shouldPreserveRawVmlPict(pictElement: XmlElement): boolean;
/**
 * Parse a `w:pict` element into an inline image, or null when it carries no
 * ordinary VML picture (no resolvable `<v:imagedata>`, or a watermark shape).
 *
 * `rootXmlns` carries the source document/header namespace declarations. They
 * are injected onto the captured VML so the raw replay stays self-contained
 * when the producer bound WordprocessingML / relationship / VML namespaces to
 * non-canonical prefixes the serializer's root does not declare.
 */
export declare function parseVmlImageContent(pictElement: XmlElement, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, previews: PreviewLedger, rootXmlns?: Record<string, string>): DrawingContent | null;
/**
 * Whether the run parser turns this `w:pict` into run content of its own.
 *
 * Exactly one owner may represent a `w:pict`: the run parser, whose drawing
 * carries the whole element as captured XML, or the text-box enrichment pass,
 * which rebuilds one `v:textbox` as an editable shape. Two owners write the
 * same artwork twice, and when the pict holds text, the saved document says it
 * twice.
 *
 * The enrichment asks this rather than re-deriving the answer from the markup:
 * its own reading (`v:imagedata` present) named only the picture path, so a
 * `v:group` claimed by the preview path was represented by both owners. It
 * reads the two decisions {@link parseVmlImageContent} makes without building
 * either result: a preview built here would be registered against the package
 * budget for a drawing the model never holds.
 */
export declare const isVmlPictParsedByRunParser: (pictElement: XmlElement, rels: RelationshipMap | null, media: Map<string, MediaFile> | null) => boolean;
