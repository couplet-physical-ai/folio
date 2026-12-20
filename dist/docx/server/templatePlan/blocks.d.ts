/** The block manifest of a DOCX: its main story as addressable, hash-pinned blocks. */
import { Result } from "better-result";
import type { Style } from "../../../types/document.js";
import { type NumberingMap } from "../../numberingParser.js";
import { type StyleMap } from "../../styleParser.js";
import type { XmlElement } from "../../xmlParser.js";
import { type Emphasis } from "./emphasis.js";
import { type LabelCounter, type ParagraphLabel } from "./labels.js";
import { type LoadedPackage } from "./package.js";
import { type ParagraphRead, type StoryState } from "./story.js";
import type { DocxBlock, DocxBlockManifest, DocxSection, DocxTabStop, TemplatePlanLineRule, TemplatePlanTrackedChanges } from "./types.js";
import { TemplatePlanError } from "./types.js";
import { type RawPart } from "./xml.js";
export declare const blockHash: (text: string, label: string | null) => string;
export type AnalyzedBlock = {
    block: DocxBlock;
    element: XmlElement;
    /** Null for a table. */
    read: ParagraphRead | null;
    label: ParagraphLabel | null;
    /** The table directly holding the block, when it is nested. */
    parentId: string | null;
    /** The top-level block the block is, or sits in. */
    topLevelId: string;
};
export type AnalyzedStory = {
    topLevel: AnalyzedBlock[];
    /** Every block in document order, nested ones included. */
    order: AnalyzedBlock[];
    byId: Map<string, AnalyzedBlock>;
    /** Paragraph blocks by the ordinal their read carries. */
    paragraphs: AnalyzedBlock[];
    state: StoryState;
    /** `w:sectPr` elements in document order, the body's own last. */
    sections: XmlElement[];
    /** Whether the body states section properties of its own. */
    hasBodySection: boolean;
    /** Names of block-level elements the walk has no reading for. */
    unreadBlocks: string[];
    warnings: string[];
};
type StoryResources = {
    styles: StyleMap;
    defaultStyleId: string | null;
    /** The language the document defaults give every run, or null. */
    defaultLanguage: string | null;
    numbering: NumberingMap | null;
    /** The alignment each paragraph style states for itself (`w:jc`). */
    alignments?: ReadonlyMap<string, string>;
    /** The indent each list level states, by definition and level. */
    levelIndents?: ReadonlyMap<string, IndentSides>;
    /** The indent the document's defaults give every paragraph. */
    defaultIndent?: IndentSides;
    /** The space in front and behind each paragraph style states for itself. */
    spacings?: ReadonlyMap<string, SpacingSides>;
    /** The space in front and behind the document's defaults give. */
    defaultSpacing?: SpacingSides;
    /** The emphasis the document's defaults give every run. */
    defaultEmphasis?: Emphasis;
};
/** A side of `w:spacing`: a measure in twentieths of a point, a side set
 *  but not as such a measure (auto spacing, counted in lines), or unset. */
type SpacingSide = number | "unmeasured" | null;
/** A line spacing as written: its value and how it is counted. */
type LineSpacing = {
    line: number;
    lineRule: TemplatePlanLineRule;
};
type SpacingSides = {
    before: SpacingSide;
    after: SpacingSide;
    line: LineSpacing | null;
};
/** The heading level a style outlines its paragraphs at, 0 being the highest. */
export declare const styleOutlineLevel: (style: Style | undefined) => number | null;
type IndentSides = {
    left: number | null;
    firstLine: number | null;
};
/**
 * The tab stops in effect: the style's, its chain resolved, under the
 * paragraph's own `w:tabs`, by position; a stop a tier clears is gone.
 */
export declare const tabStopsInEffect: (ofStyle: readonly {
    position: number;
    alignment: string;
    leader?: string;
}[] | undefined, own: XmlElement | null) => DocxTabStop[];
/** The alignment each style of a styles part states for itself (`w:jc`). */
export declare const statedAlignments: (stylesPath: string | null, stylesXml: string | null) => Map<string, string>;
/** The alignment of the nearest style in the `basedOn` chain that states one. */
export declare const styleAlignment: (styleId: string | null, styles: StyleMap, stated: ReadonlyMap<string, string>) => string | null;
/**
 * The space in front and behind each style of a styles part states for
 * itself (`w:spacing`), and what the document's defaults state. A side a
 * style does not state as a measure is null.
 */
export declare const statedSpacings: (stylesPath: string | null, stylesXml: string | null) => {
    styles: Map<string, SpacingSides>;
    defaults: SpacingSides;
};
/** What a style states of the look of its text; null where it states
 *  nothing. */
type StatedLook = {
    bold: boolean | null;
    /** In half-points. */
    size: number | null;
    keepNext: boolean | null;
    pageBreakBefore: boolean | null;
    /** In twentieths of a point. */
    indentLeft: number | null;
};
/** The look each style of the styles part states itself, by style id, and
 *  the look the document's defaults state. */
export declare const statedLooks: (stylesPath: string | null, stylesXml: string | null) => {
    styles: Map<string, StatedLook>;
    defaults: StatedLook;
};
/**
 * The look a style gives its text: each property from the nearest style in
 * the `basedOn` chain that states it, then from the document's defaults.
 * Without a statement text is not bold and a paragraph is not kept with the
 * next; the size and the left indent stay null, which leaves the size to
 * the application and the indent to a list level, if the style has one.
 */
export declare const styleLook: (styleId: string | null, styles: StyleMap, { styles: stated, defaults }: ReturnType<typeof statedLooks>) => {
    bold: boolean;
    size: number | null;
    keepNext: boolean;
    pageBreakBefore: boolean;
    indentLeft: number | null;
};
/**
 * The sections of a story with what each states. A body without section
 * properties of its own still ends in a section, which states nothing.
 */
export declare const storySections: ({ sections, hasBodySection, }: AnalyzedStory) => DocxSection[];
/**
 * Whether a bookmark of `read` holds all of the paragraph's content. In a
 * reading that keeps tracked changes the paragraph's own content begins
 * behind the last paragraph mark deleted in it (what stands in front is the
 * paragraph the mark ended) and ends in front of a mark somebody inserted.
 */
export declare const bookmarkEncloses: (read: ParagraphRead | null, name: string, 
/** Text in front of the bookmark that is no content of the paragraph's
 *  own: a label written as text. */
lead?: string) => boolean;
/**
 * Where each bookmark of a story stands: the paragraph it starts in, where
 * it also ends there or further on, and whether it holds all of that
 * paragraph's content. A bookmark that takes its paragraph's mark along
 * ends in front of anything of the next paragraph and holds all of it when
 * it starts at the paragraph's beginning. Null for one that ends in front
 * of its start or not at all. The first bookmark of a name counts.
 */
export declare const bookmarkTargetsOf: (story: AnalyzedStory) => Map<string, {
    blockId: string;
    whole: boolean;
} | null>;
type AnalyzeStoryOptions = {
    container: XmlElement;
    resources: StoryResources;
    counter?: LabelCounter;
    /** Read inline insertions and deletions as tagged atoms. */
    keepsRevisions?: boolean;
};
export declare const analyzeStory: ({ container, resources, counter, keepsRevisions, }: AnalyzeStoryOptions) => AnalyzedStory;
export type AnalyzedNote = {
    id: string;
    element: XmlElement;
    text: string;
    paragraphs: ParagraphRead[];
    /** Whether the note holds a table or another block that is not a paragraph. */
    hasOtherBlocks: boolean;
};
export type AnalyzedNotes = {
    kind: "footnotes" | "endnotes";
    path: string | null;
    part: RawPart | null;
    /** Notes with content; separators are left out. */
    notes: AnalyzedNote[];
    byId: Map<string, AnalyzedNote>;
    /** Every `w:id` the part uses, separators included. */
    usedIds: number[];
    state: StoryState;
};
export type AnalyzedDocument = {
    /** Text colours and run shading a plan keeps (`textColors: "keep"`), as
     *  `color:RRGGBB` and `shd:RRGGBB`; absent where it keeps none. */
    keptColors?: ReadonlySet<string>;
    pkg: LoadedPackage;
    document: RawPart;
    body: XmlElement;
    story: AnalyzedStory;
    styles: StyleMap;
    /** The emphasis the document defaults give every run. */
    defaultEmphasis: Emphasis;
    stylesPath: string | null;
    stylesXml: string | null;
    defaultStyleId: string | null;
    numbering: NumberingMap | null;
    numberingPath: string | null;
    numberingXml: string | null;
    footnotes: AnalyzedNotes;
    endnotes: AnalyzedNotes;
    manifest: DocxBlockManifest;
};
/** Open a package and analyse its main story, notes, styles and numbering. */
export declare const analyzeDocument: (bytes: Uint8Array, { keepsRevisions }?: {
    keepsRevisions?: boolean;
}) => Promise<Result<AnalyzedDocument, TemplatePlanError>>;
/** The view a plan states, when what was handed in is shaped like a plan
 *  at all; its shape is checked where the plan is resolved. */
export declare const viewOf: (plan: unknown) => TemplatePlanTrackedChanges | undefined;
/**
 * A source read with its tracked changes kept: the blocks are those of the
 * accepted view, and the atoms of an insertion or a deletion carry its tag,
 * a paragraph mark's among them; an inserted table row keeps its record and
 * a deleted one is set aside whole. A change that is not carried yet (a
 * table cell, a move) or cannot be tagged is refused with what stands in the
 * way, for the caller to offer one view instead.
 */
/**
 * A document read with its tracked changes kept, source or output alike:
 * deleted paragraph marks carried as deletions inside the joined paragraph,
 * inline insertions and deletions as tagged atoms. The manifest keeps the
 * hash of the bytes that were given.
 */
export declare const analyzeKeptForm: (bytes: Uint8Array) => Promise<Result<AnalyzedDocument, TemplatePlanError>>;
/**
 * Analyse a source in the view a caller chose of its tracked changes, or
 * as it stands. In a view, the package that is analysed is the resolved
 * one, while the manifest keeps the hash of the bytes that were given: a
 * plan pins the file, not a rewriting of it. Without a view, a document
 * that tracks changes says what it tracks.
 */
export declare const analyzeSource: (bytes: Uint8Array, view: TemplatePlanTrackedChanges | undefined) => Promise<Result<AnalyzedDocument, TemplatePlanError>>;
/**
 * Read a DOCX into the blocks a template plan addresses: ids, visible text,
 * rendered list labels, styles and a hash per block, plus its notes. With
 * `trackedChanges`, the blocks are those of that view of a document with
 * tracked changes; with `keep`, those of the accepted view, read off the
 * document as it stands, or the refusal a plan that keeps them would get.
 */
export declare const analyzeDocxBlocks: (docx: Uint8Array, options?: {
    trackedChanges?: TemplatePlanTrackedChanges;
}) => Promise<Result<DocxBlockManifest, TemplatePlanError>>;
export {};
