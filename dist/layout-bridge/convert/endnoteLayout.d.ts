/**
 * Endnote areas (ECMA-376 §17.11).
 *
 * Endnotes are not reserved per page the way footnotes are. `w:pos` puts them
 * after the last body block of the document (`docEnd`, the default) or of each
 * section (`sectEnd`), where they paginate as body content does: they are
 * spliced into the body's block list and the same measure and paginate path
 * places them. Each area opens with the `w:separator` endnote story, and every
 * page it continues onto opens with the `w:continuationSeparator` story, as
 * the endnotes part holds them (§17.11.23): their paragraphs take their
 * spacing from the cascade like any other. A part without one of them opens
 * with the story a package is written with: one paragraph, no space after,
 * single line spacing, holding the separator mark.
 *
 * A note's blocks carry positions in the note's own document, so they are
 * stripped of them before joining the body flow: a click, a caret or a
 * selection in the body must never resolve into a note. The painted note is
 * addressed by its story instead, which is what the note editor opens.
 */
import { type FlowBlock, type Measure, type NoteAreaLayout } from "../../layout-engine/types.js";
import { type GutterSettings } from "../../paged-layout/sectionGeometry.js";
import type { Endnote, EndnotePosition, EndnoteProperties, SectionProperties } from "../../types/document.js";
import type { NoteStoryKey } from "../../types/editor-story.js";
import { type ConvertFootnoteOptions, type MeasureBlocksFn } from "./footnoteLayout.js";
type EndnoteNumberingInput = {
    blocks: readonly FlowBlock[];
    endnotes: readonly Endnote[] | undefined;
    sections: readonly (SectionProperties | undefined)[];
    defaults: EndnoteProperties | undefined;
};
/** Use the referring section's settings even when a later section displays the note. */
export declare function resolveEndnoteNumbering({ blocks, endnotes, sections, defaults, }: EndnoteNumberingInput): {
    displayNumbers: Map<number, number>;
    displayTexts: Map<number, string>;
};
/** One endnote area and the body position it follows. */
type EndnoteArea = {
    /**
     * The body `sectionBreak` block the area precedes, counted from zero; `null`
     * places it after the last body block.
     */
    beforeSectionBreak: number | null;
    blocks: FlowBlock[];
    measures: Measure[];
};
export type PreparedEndnoteAreas = {
    areas: readonly EndnoteArea[];
    noteAreas: NoteAreaLayout;
    /** The endnote each area content block belongs to, by block id. */
    noteStoryByBlockId: ReadonlyMap<string, NoteStoryKey>;
};
export type PrepareEndnoteAreasInput = {
    /** The body's top-level flow blocks, markers already renumbered. */
    blocks: readonly FlowBlock[];
    endnotes: readonly Endnote[] | undefined;
    /** Endnote `w:id` → reference-order number, as the body markers show it. */
    displayNumbers: ReadonlyMap<number, number>;
    /** Endnote `w:id` → the formatted number the body marker shows. */
    displayTexts: ReadonlyMap<number, string>;
    position: EndnotePosition;
    /**
     * Section properties by section index: `w:noEndnote`, and the column width
     * an area wraps to in the section it follows.
     */
    sections: readonly (SectionProperties | undefined)[];
    /** Which margin each section's gutter joins. */
    gutterSettings: GutterSettings | undefined;
    /** The endnotes part's `w:separator` and `w:continuationSeparator` stories. */
    separatorStories: {
        separator: Endnote | undefined;
        continuationSeparator: Endnote | undefined;
    };
    options: ConvertFootnoteOptions & {
        measureBlocks: MeasureBlocksFn;
    };
};
/**
 * Convert and measure every referenced endnote into the areas `w:pos` asks
 * for. `undefined` when no reference names a note, so a document without
 * endnotes lays out exactly as it did before.
 */
export declare function prepareEndnoteAreas(input: PrepareEndnoteAreasInput): PreparedEndnoteAreas | undefined;
/**
 * The body blocks with each endnote area in place: before the section break
 * that ends the section it follows, or after the last body block.
 */
export declare function spliceEndnoteAreas(blocks: FlowBlock[], measures: Measure[], prepared: PreparedEndnoteAreas | undefined): {
    blocks: FlowBlock[];
    measures: Measure[];
};
/**
 * The endnotes a `docEnd` area collects after the body's last block, for
 * `toFlowBlocks`' `trailingEndnoteIds`. Empty for `sectEnd`, whose final area
 * depends on where the references fall.
 */
export declare function trailingEndnoteIds(endnotes: readonly Endnote[] | undefined, position: EndnotePosition): ReadonlySet<number>;
/** `w:pos` for the document: the settings value, else the final section's. */
export declare function resolveEndnotePosition(settingsPosition: EndnotePosition | undefined, finalSection: SectionProperties | undefined): EndnotePosition;
/** The first column's width in a section: what an endnote area there wraps to. */
export declare function endnoteAreaWidth(section: SectionProperties | undefined, gutterSettings: GutterSettings | undefined): number;
export {};
