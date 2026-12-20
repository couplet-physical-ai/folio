import { type ParagraphNumberingOverride } from "@stll/docx-core/model";
import { type NumberingMap } from "../docx/numberingParser.js";
/**
 * Which list the selection sits in, for a toolbar.
 *
 * One union, in core, for both adapters. There used to be three declarations
 * of this — React's `ui/ListButtons`, Vue's `utils/listState`, and a third in
 * Vue's editor types whose `type` had widened to `string` — none importing
 * another and none covered by a parity gate, so they drifted without anything
 * able to see it.
 *
 * The union also retires the `isInList` flag, which restated `type !== "none"`,
 * and the `numId` that was meaningful only when it was set: a state such as
 * `{ type: "none", isInList: true, numId: 7, level: -1 }` was representable and
 * meant nothing.
 */
export type ListState = {
    readonly type: "none";
} | {
    readonly type: "bullet";
    readonly level: number;
    readonly numId?: number;
} | {
    readonly type: "numbered";
    readonly level: number;
    readonly numId?: number;
};
/** The kinds of list a toolbar distinguishes. */
export type ListType = ListState["type"];
/** The selection is in no list. */
export declare const NO_LIST_STATE: {
    readonly type: "none";
};
/** A selection that is in a list, so it has a level. */
export type ActiveListState = Exclude<ListState, {
    type: "none";
}>;
/**
 * Whether the selection is in a list at all: the one reader over the
 * discriminator, so no consumer spells the empty arm itself.
 */
export declare const isInListState: (state: ListState | undefined) => state is ActiveListState;
/** The list level the selection sits at, zero when it is in no list. */
export declare const listStateLevel: (state: ListState | undefined) => number;
/**
 * The toolbar's view of a paragraph's stated numbering.
 *
 * Which kind of list it is comes from the numbering definitions, through the
 * registry's own reader: a level whose `w:numFmt` is `bullet` is a bullet list
 * and anything else is a numbered one. The adapters used to decide it from the
 * id — `numId === 1` meant bullets — which was true only of documents Folio
 * had created itself, and read a hundred-item bulleted import as numbered.
 *
 * A cancellation and a level with no resolved id are not lists. Callers that
 * have a style tier must merge it before asking for toolbar state.
 */
export declare const resolveListState: (numbering: NumberingMap | null | undefined, numPr: ParagraphNumberingOverride | undefined) => ListState;
/** Whether two toolbar list states say the same thing. */
export declare const sameListState: (left: ListState | undefined, right: ListState | undefined) => boolean;
