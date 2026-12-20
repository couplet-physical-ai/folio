/**
 * Which paragraph content a container that holds inline content admits.
 *
 * A revision wrapper (`w:ins`, `w:del`, `w:moveFrom`, `w:moveTo`), an inline
 * content control (`w:sdt`), a link and a simple field are all parsed by
 * recursing into their children and then re-wrapping what came back, and folio
 * asks the question in two places: the parser lifts out whatever the container
 * may not hold, and the editor's save path filters the content it rebuilt.
 * Lifting content out moves it from inside the container to outside it — a run
 * lifted out of a `w:ins` is no longer inserted, and accepting or rejecting the
 * revision both keep it.
 *
 * So the admission is a fact about the content model, written here once and
 * bound to that model: `AdmissionMap<T>` demands `true` for exactly the types
 * `T` holds, so the map cannot say yes to something the union rejects, and the
 * union cannot gain a member the map still lifts out.
 */
import type { Hyperlink, InlineSdt, InlineWrapper, ParagraphContent, PreservedInline, Run, SimpleField, TrackedRunChange, TrackedRunContent } from "../types/document.js";
/**
 * What a run-level tracked-change wrapper keeps inside itself (CT_RunTrackChange).
 *
 * Runs, links, fields, bookmark and move-range boundaries, equations, nested
 * revisions and markup folio does not model.
 *
 * The transparent wrappers are admitted too: `w:bdo` / `w:dir` state how their
 * content is laid out, and `w:sdt` states what the content is bound to.
 * Neither says anything about the revision, so lifting one out of a revision
 * takes its text out of the revision with it.
 *
 * Range markers stay inside the revision that owns their authored position.
 * Comment range markers are positions even though the editor projects their
 * extent as marks; lifting a marker changes which side of the tracked content
 * owns that position when the revision is resolved.
 */
export declare const TRACKED_CHANGE_WRAPPER_CONTENT: {
    readonly inlineWrapper: true;
    readonly bookmarkEnd: true;
    readonly bookmarkStart: true;
    readonly complexField: true;
    readonly deletion: true;
    readonly hyperlink: true;
    readonly inlineSdt: true;
    readonly insertion: true;
    readonly mathEquation: true;
    readonly moveFrom: true;
    readonly moveTo: true;
    readonly preservedInline: true;
    readonly run: true;
    readonly simpleField: true;
    readonly commentRangeEnd: true;
    readonly commentRangeStart: true;
    readonly commentReference: true;
    readonly moveFromRangeEnd: true;
    readonly moveFromRangeStart: true;
    readonly moveToRangeEnd: true;
    readonly moveToRangeStart: true;
};
/**
 * What an inline content control keeps inside `<w:sdtContent>`.
 *
 * Mirror of upstream eigenpal/docx-editor PR #482 (commit 29f95751d), plus
 * the bidirectional wrapper: OOXML allows runs, hyperlinks, simple/complex
 * fields, nested SDTs, tracked insertions/deletions/moves, math, markup folio
 * does not model, and the bidirectional controls directly inside
 * `<w:sdtContent>`.
 *
 * The bookmark and comment boundaries are admitted for the reason the
 * revision wrapper admits them: `CT_SdtContentRun` reaches
 * `EG_RangeMarkupElements` through
 * `EG_RunLevelElts`, so the marker is valid where Word wrote it, and lifting
 * it out changes what the bookmark covers. A range whose extent was the
 * control's content comes back covering the control plus whatever follows, so
 * a `REF` field or a link to it resolves to the wrong text.
 *
 * Point comment references are lifted from their required run carrier and
 * rebuilt as a run by the serializer; they are not emitted as direct
 * `<w:sdtContent>` children. Move-range boundaries stay where the source put
 * them. The editor has zero-width boundary nodes for them, so lifting one
 * beside the control would change which content the tracked move covers
 * without any representational need. Comment range boundaries are
 * paragraph-position markers in the editor, but `CT_SdtContentRun` also
 * admits them as direct children. Keeping them here preserves the authored
 * container when neighboring wrappers collapse.
 */
export declare const INLINE_SDT_CONTENT: {
    readonly inlineWrapper: true;
    readonly bookmarkEnd: true;
    readonly bookmarkStart: true;
    readonly complexField: true;
    readonly deletion: true;
    readonly hyperlink: true;
    readonly inlineSdt: true;
    readonly insertion: true;
    readonly mathEquation: true;
    readonly moveFrom: true;
    readonly moveTo: true;
    readonly preservedInline: true;
    readonly run: true;
    readonly simpleField: true;
    readonly commentRangeEnd: true;
    readonly commentRangeStart: true;
    readonly commentReference: true;
    readonly moveFromRangeEnd: true;
    readonly moveFromRangeStart: true;
    readonly moveToRangeEnd: true;
    readonly moveToRangeStart: true;
};
/**
 * What a `w:hyperlink` keeps inside itself (CT_Hyperlink).
 *
 * Runs, the bookmark boundaries a link's target sits on, markup folio does not
 * model, and the four transparent wrappers: `CT_Hyperlink` is `EG_PContent`,
 * which declares `w:bdo`, `w:dir`, `w:smartTag` and the run-level
 * `w:customXml`, so `w:hyperlink > w:bdo > w:r` is a link an author may write
 * and folio reads it as authored.
 *
 * A revision is not admitted, and the exclusion is the model's, not the
 * schema's: OOXML nests `w:ins` inside `w:hyperlink` and folio nests the link
 * inside the revision, so the paragraph parser hoists one around the link.
 */
export declare const HYPERLINK_CONTENT: {
    readonly bookmarkEnd: true;
    readonly bookmarkStart: true;
    readonly commentRangeEnd: true;
    readonly commentRangeStart: true;
    readonly commentReference: true;
    readonly inlineWrapper: true;
    readonly preservedInline: true;
    readonly run: true;
    readonly complexField: true;
    readonly deletion: false;
    readonly hyperlink: false;
    readonly inlineSdt: false;
    readonly insertion: false;
    readonly mathEquation: false;
    readonly moveFrom: false;
    readonly moveFromRangeEnd: true;
    readonly moveFromRangeStart: true;
    readonly moveTo: false;
    readonly moveToRangeEnd: true;
    readonly moveToRangeStart: true;
    readonly simpleField: false;
};
/**
 * What the parser reads as a `w:fldSimple`'s own typed children
 * (CT_SimpleField).
 *
 * The cached result's runs and the link one may carry, the same four
 * transparent wrappers `EG_PContent` declares, the tracked changes around
 * them, and markup folio does not model. Every other child it keeps as the
 * markup it is. `w:fldData` is the field's own child rather than its
 * content, so it rides `dispatchChildren`'s sink like any other capture.
 *
 * The model's field holds more ({@link isSimpleFieldContent}): what a
 * tracked change inside it holds, which resolving the change leaves there.
 */
export declare const SIMPLE_FIELD_READ_CONTENT: {
    readonly hyperlink: true;
    readonly inlineWrapper: true;
    readonly preservedInline: true;
    readonly run: true;
    readonly bookmarkEnd: false;
    readonly bookmarkStart: false;
    readonly commentRangeEnd: false;
    readonly commentRangeStart: false;
    readonly commentReference: false;
    readonly complexField: false;
    readonly deletion: true;
    readonly inlineSdt: false;
    readonly insertion: true;
    readonly mathEquation: false;
    readonly moveFrom: true;
    readonly moveFromRangeEnd: false;
    readonly moveFromRangeStart: false;
    readonly moveTo: true;
    readonly moveToRangeEnd: false;
    readonly moveToRangeStart: false;
    readonly simpleField: false;
};
/**
 * Every paragraph content kind is a tracked change child. The reader keeps a
 * tracked change whole on this: its resolution joins describe the one wrapper.
 * A model kind outside `TrackedRunContent` turns this type to `never`, so the
 * build fails until reading such a change is designed.
 */
export declare const EVERY_PARAGRAPH_CONTENT_IS_TRACKED_CHILD: (typeof TRACKED_CHANGE_WRAPPER_CONTENT)[ParagraphContent["type"]] extends true ? true : never;
/**
 * Whether a revision wrapper keeps this content inside itself.
 *
 * Generic in the input so a caller that has already narrowed its content
 * keeps that narrowing: filtering a list the bidirectional wrappers are
 * already flattened out of must not put one back into the result type.
 */
export declare const isTrackedChangeWrapperChild: <Content extends ParagraphContent>(content: Content) => content is Extract<Content, TrackedRunContent>;
/** Whether an inline content control keeps this content inside `<w:sdtContent>`. */
export declare const isInlineSdtContent: <Content extends ParagraphContent>(content: Content) => content is Extract<Content, InlineSdt["content"][number]>;
/** Whether a `w:hyperlink` keeps this content inside itself. */
export declare const isHyperlinkContent: <Content extends ParagraphContent>(content: Content) => content is Extract<Content, Hyperlink["children"][number]>;
/**
 * Whether a `w:fldSimple` keeps this content inside itself: what a tracked
 * change inside it holds, so resolving one leaves its content in the field.
 */
export declare const isSimpleFieldContent: <Content extends ParagraphContent>(content: Content) => content is Extract<Content, SimpleField["content"][number]>;
/**
 * Whether the parser reads this content as a `w:fldSimple`'s own typed child
 * ({@link SIMPLE_FIELD_READ_CONTENT}) rather than the markup it keeps.
 */
export declare const isSimpleFieldReadContent: <Content extends ParagraphContent>(content: Content) => content is Extract<Content, Run | Hyperlink | InlineWrapper | PreservedInline | TrackedRunChange>;
/**
 * Whether a transparent wrapper holds, at any depth, content a link cannot
 * hold. The model types a wrapper's content as any paragraph content, so a
 * wrapper inside a link may hold an equation, a revision, a field or a
 * content control that the link itself may not.
 */
export declare const holdsUnlinkableContent: (item: ParagraphContent) => boolean;
/**
 * Inline content with every link whose wrapper holds content the link cannot
 * hold split into pieces that content's containers own. The editor carries a
 * link as a mark on the leaves of its runs; an equation or a revision inside
 * one has no place under that mark, and was dropped. Returns `content` itself
 * when nothing in it needed splitting.
 */
export declare const withLinkedPiecesInWrappers: (content: readonly ParagraphContent[]) => readonly ParagraphContent[];
