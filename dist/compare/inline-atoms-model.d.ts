/**
 * Restore the inline atoms a comparison's text operations leave out, on the
 * document model: fields, embedded pictures and page breaks the revised story
 * has where the reviewed story has none (or the other way round), and the note
 * references whose markers those operations wrote as text.
 *
 * The reviewed story is read as accepting every change would leave it, so it
 * lines up block for block with the revised story; each character of that view
 * keeps the paragraph and offset it occupies in the story as it stands, and
 * the result is a batch of document operations addressed there. Nothing here
 * edits a document: the batch applies as one commit, in order.
 */
import { type DocumentOp, type OpStory } from "@stll/docx-core/ops";
import type { FolioRevisionStamp } from "../ai-edits/applyTypes.js";
import type { NoteReferenceLabels } from "../ai-edits/note-references.js";
import type { FolioAIEditSnapshot } from "../ai-edits/types.js";
import type { Hyperlink, Paragraph, ParagraphContent, Run, RunContent, TextFormatting, TrackedChangeInfo } from "../types/document.js";
import { type DeepReadonly, type ReadonlyDocument } from "../types/documentModel.js";
import { type AtomActionDisposition } from "./inline-atom-alignment.js";
/** One story of a document model. */
export type InlineAtomStory = {
    document: ReadonlyDocument;
    story: OpStory;
};
type MatchInlineAtomsOnModelOptions = InlineAtomStory & {
    /**
     * The revised story, accepted, and the snapshot the comparison planned
     * against, whose block ids name the revised blocks a change describes.
     */
    target: InlineAtomStory & {
        snapshot: FolioAIEditSnapshot;
    };
    revisionStamp: FolioRevisionStamp;
    /** First id reserved for this comparison, before planned operations allocated ids. */
    originalRevisionIdSeed: number;
    author: string;
    maxRanges: number;
    /** The markers the comparison's operations wrote note references as. */
    noteReferenceLabels: NoteReferenceLabels;
    /**
     * The notes the base package defines, as `footnote:<id>` / `endnote:<id>`.
     * A reference the comparison writes may only name one of them. Defaults to
     * the notes the story already references.
     */
    baseNotes?: ReadonlySet<string>;
};
type MatchInlineAtomsOnModelResult = {
    status: "matched";
    /** Applies as one batch, in order, to `document`. */
    operations: readonly DocumentOp[];
    nextRevisionId: number;
    changedTargetBlockIds: readonly string[];
    rangeCount: number;
} | {
    status: "unalignable";
    refusal: InlineAtomRefusal;
} | {
    status: "budget-exceeded";
};
/**
 * Why a reviewed story's inline atoms could not be matched to the revised
 * story's. `block` is the index of the aligned block the matcher stopped at.
 */
export type InlineAtomRefusal = 
/** The two stories read as different numbers of blocks. */
{
    reason: "block-count";
    live: number;
    target: number;
}
/** A note reference both keep at one offset names another note. */
 | {
    reason: "note-reference-differs";
    block: number;
}
/** A revised reference names a note the base package does not define. */
 | {
    reason: "note-missing";
    block: number;
}
/** The marker the comparison wrote for a reference has no story position. */
 | {
    reason: "note-marker-unplaced";
    block: number;
}
/** The marker for a reference is not text this comparison inserted. */
 | {
    reason: "note-marker-not-inserted";
    block: number;
}
/** The reviewed story keeps a reference the revised block does not have. */
 | {
    reason: "note-reference-unmatched";
    block: number;
}
/** The blocks' unsupported carriers differ even with field results omitted. */
 | {
    reason: "block-topology";
    block: number;
}
/** An atom to remove sits in a deletion or in a revision the base carried. */
 | {
    reason: "atom-not-removable";
    block: number;
    atom: AtomRevisionState;
}
/** A revised atom has no position in the reviewed block. */
 | {
    reason: "insertion-point-missing";
    block: number;
}
/** A revised field result runs past the reviewed block's text. */
 | {
    reason: "field-result-unplaced";
    block: number;
}
/** A revised field result is not plain text the comparison can replace. */
 | {
    reason: "field-result-not-replaceable";
    block: number;
}
/** A planned range collapsed once earlier edits were mapped over it. */
 | {
    reason: "range-collapsed";
    action: Action["kind"];
}
/** The document model refused a planned operation. */
 | {
    reason: "operation-refused";
    refusal: string | undefined;
};
/** Why an atom's leaf cannot be removed by this comparison. */
type AtomRevisionState = "deleted" | "inserted-in-base";
/** The refusal as a verification failure states it. */
export declare const describeInlineAtomRefusal: (refusal: InlineAtomRefusal) => string;
type InlineNode = ParagraphContent | RunContent;
type ReadonlyInline = DeepReadonly<InlineNode>;
type ReadonlyParagraph = DeepReadonly<Paragraph>;
type ReadonlyRun = DeepReadonly<Run>;
/** A place in a paragraph's offset space (see `TextPosition`). */
type Gap = {
    offset: number;
    zeroWidthBefore: number;
};
/** A place in the story as it stands, ordered by paragraph, then offset. */
type LivePoint = Gap & {
    paraId: string;
    order: number;
};
type LeafWidth = "characters" | "unit" | "zeroWidth";
/** One leaf of a paragraph's content tree, with what holds it. */
type ModelLeaf = {
    node: ReadonlyInline;
    width: LeafWidth;
    /** The run holding a run child. */
    run: ReadonlyRun | undefined;
    /** The link holding the leaf, innermost. */
    link: DeepReadonly<Hyperlink> | undefined;
    /** Inside a tracked deletion or move away: accepting removes it. */
    removed: boolean;
    /** The tracked insertion or move holding the leaf, innermost. */
    insertion: DeepReadonly<TrackedChangeInfo> | undefined;
    before: Gap;
    after: Gap;
};
/** One paragraph of a story with its leaves. */
export type StoryParagraph = {
    paragraph: ReadonlyParagraph;
    paraId: string;
    order: number;
    leaves: readonly ModelLeaf[];
};
/**
 * Paragraphs that accepting every change leaves as one: each but the last has
 * a mark the change removes, and the last keeps its id.
 */
type AcceptedChain = readonly StoryParagraph[];
type StoryReading = {
    /** In the order the editor's text blocks stand. */
    chains: readonly AcceptedChain[];
    /** Every paragraph, rows a change removes included. */
    paragraphs: readonly StoryParagraph[];
    /** Text-box shapes read as gone: see {@link emptyTextBoxesOf}. */
    removedTextBoxes: ReadonlySet<ReadonlyInline>;
    /** How many text boxes accepting leaves standing. */
    standingTextBoxes: number;
};
/**
 * Range boundaries: no revision records adding or removing one, so a
 * paragraph accepting joins keeps the bookmarks and comment ranges of the
 * one it took in, where the revision may hold none. They carry no content
 * and say nothing about where an atom is restored.
 */
export declare const RANGE_BOUNDARY_TYPES: ReadonlySet<string>;
export declare const readStoryOf: ({ document, story }: InlineAtomStory, removedTextBoxes?: ReadonlySet<ReadonlyInline>) => StoryReading;
/** A relationship reference inside verbatim markup (`r:id`, `r:embed`, ...). */
export declare const RELATIONSHIP_ATTRIBUTE: RegExp;
type InsertAction = {
    kind: "insert";
    from: LivePoint;
    content: DeepReadonly<ParagraphContent>;
    targetBlockId: string | undefined;
};
type DeleteAction = {
    kind: "delete";
    from: LivePoint;
    to: LivePoint;
    disposition: AtomActionDisposition;
    targetBlockId: string | undefined;
};
type ReplaceTextAction = {
    kind: "replace-text";
    from: LivePoint;
    to: LivePoint;
    content: DeepReadonly<ParagraphContent>;
    textDisposition: AtomActionDisposition;
    targetBlockId: string | undefined;
};
/**
 * Turn the marker text a comparison operation wrote (`[^1]`) back into the
 * note reference the target holds there, inside that same insertion.
 */
type NoteReferenceAction = {
    kind: "note-reference";
    from: LivePoint;
    to: LivePoint;
    content: DeepReadonly<ParagraphContent>;
    insertion: DeepReadonly<TrackedChangeInfo>;
    targetBlockId: string | undefined;
};
type ReplaceAtomAction = {
    kind: "replace-atom";
    from: LivePoint;
    to: LivePoint;
    text: string;
    atomDisposition: AtomActionDisposition;
    formatting: DeepReadonly<TextFormatting> | undefined;
    targetBlockId: string | undefined;
};
type Action = InsertAction | DeleteAction | ReplaceTextAction | ReplaceAtomAction | NoteReferenceAction;
/**
 * Restore field, picture and page-break atoms omitted by text-only comparison
 * operations, and the note references whose markers they wrote as text, as
 * document operations on the reviewed story.
 */
export declare const matchInlineAtomsOnModel: ({ document, story, target, revisionStamp, originalRevisionIdSeed, author, maxRanges, noteReferenceLabels, baseNotes, }: MatchInlineAtomsOnModelOptions) => MatchInlineAtomsOnModelResult;
export {};
