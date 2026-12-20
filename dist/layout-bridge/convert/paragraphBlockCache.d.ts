/**
 * Paragraph blocks kept across the conversions of one editor's document.
 *
 * Converting a paragraph reads the node, the conversion constants, the marker
 * the list counters give it, and its position. An unchanged paragraph is the
 * same ProseMirror node in the next document, so a block converted from that
 * node at the same marker is the block converting it again would give, moved
 * by however far the paragraph moved. Its id is the one the conversion order
 * hands out where it sits now.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { ParagraphBlock } from "../../layout-engine/types.js";
import type { FlowConversionOptions } from "./flowConversionShared.js";
import type { ParagraphListMarker } from "./paragraphAttrs.js";
import type { RecordedConversion } from "./topLevelConversion.js";
export declare class ParagraphBlockCache {
    private constants;
    private paragraphs;
    private conversion;
    /** Start over unless every conversion constant converts as the one the kept blocks were converted with. */
    use(options: FlowConversionOptions): void;
    /**
     * The last conversion, when it converted a document with the same document
     * attributes under the constants `use` was last given.
     */
    lastConversion(doc: PMNode): RecordedConversion | undefined;
    /** Keep what converting each top-level node gave, for the next conversion. */
    recordConversion(conversion: RecordedConversion | undefined): void;
    /** The block converting `node` at `pmStart` with `listMarker` gives, under `id`. */
    take(node: PMNode, pmStart: number, listMarker: ParagraphListMarker, id: () => ParagraphBlock["id"]): ParagraphBlock | undefined;
    /**
     * Keep the block converting `node` at `pmStart` gave, unless converting it
     * read other blocks. Call before anything else writes to `block`.
     */
    keep(node: PMNode, pmStart: number, listMarker: ParagraphListMarker, block: ParagraphBlock): void;
}
