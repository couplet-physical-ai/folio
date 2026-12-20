import type { Mark, Node as PMNode } from "prosemirror-model";
import { type ReadProseMirrorAttrsResult } from "../../internal/prosemirrorAttrBoundary.js";
import type { BlockCustomXmlAttrs, BlockSdtAttrs, CharacterSpacingAttrs, CharacterStyleAttrs, CommentAttrs, EmphasisMarkAttrs, FieldAttrs, FontFamilyAttrs, FontSizeAttrs, FootnoteRefAttrs, HardBreakAttrs, HighlightAttrs, HyperlinkAttrs, ImageAttrs, InlineWrapperAttrs, InlineWrapperLayer, LanguageAttrs, MathAttrs, PageBreakRunAttrs, ParagraphAttrs, PreservedBlockAttrs, PreservedXmlAttrs, RunFormattingOverrideAttrs, RunIdentityMarkAttrs, RunPropertyChangeMarkAttrs, RunShadingAttrs, SdtAttrs, ShapeAttrs, StrikeAttrs, SymbolAttrs, TabAttrs, TableAttrs, TableCellAttrs, TableRowAttrs, TextBoxAttrs, TextColorAttrs, TextEffectAttrs, TrackedChangeMarkAttrs, TrackedRevisionAncestor, UnderlineAttrs } from "../schema/index.js";
export type { ProseMirrorAttrIssue, ReadProseMirrorAttrsResult, } from "../../internal/prosemirrorAttrBoundary.js";
export declare const readParagraphAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<Readonly<ParagraphAttrs>>;
export declare const expectParagraphAttrs: (node: PMNode) => Readonly<ParagraphAttrs>;
export declare const readHardBreakAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<HardBreakAttrs>;
export declare const expectHardBreakAttrs: (node: PMNode) => HardBreakAttrs;
export declare const readPageBreakRunAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<PageBreakRunAttrs>;
export declare const expectPageBreakRunAttrs: (node: PMNode) => PageBreakRunAttrs;
export declare const readTabAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<TabAttrs>;
export declare const expectTabAttrs: (node: PMNode) => TabAttrs;
export declare const readSymbolAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<SymbolAttrs>;
export declare const expectSymbolAttrs: (node: PMNode) => SymbolAttrs;
export declare const readPreservedXmlAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<PreservedXmlAttrs>;
export declare const expectPreservedXmlAttrs: (node: PMNode) => PreservedXmlAttrs;
export declare const readPreservedBlockAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<PreservedBlockAttrs>;
export declare const expectPreservedBlockAttrs: (node: PMNode) => PreservedBlockAttrs;
export declare const readTableAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<Readonly<TableAttrs>>;
export declare const expectTableAttrs: (node: PMNode) => Readonly<TableAttrs>;
export declare const readTableRowAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<Readonly<TableRowAttrs>>;
export declare const expectTableRowAttrs: (node: PMNode) => Readonly<TableRowAttrs>;
export declare const readTableCellAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<TableCellAttrs>;
export declare const expectTableCellAttrs: (node: PMNode) => TableCellAttrs;
export declare const readImageAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<ImageAttrs>;
export declare const expectImageAttrs: (node: PMNode) => ImageAttrs;
export declare const isValidEmptyFieldResultRuns: (value: unknown) => value is NonNullable<FieldAttrs["_docxEmptyResultRuns"]>;
export declare const isValidFieldCode: (value: unknown) => value is NonNullable<FieldAttrs["_docxFieldCode"]>;
export declare const readFieldAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<FieldAttrs>;
export declare const expectFieldAttrs: (node: PMNode) => FieldAttrs;
export declare const readMathAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<MathAttrs>;
export declare const expectMathAttrs: (node: PMNode) => MathAttrs;
export declare const readSdtAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<SdtAttrs>;
export declare const expectSdtAttrs: (node: PMNode) => SdtAttrs;
export declare const readBlockCustomXmlAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<BlockCustomXmlAttrs>;
export declare const expectBlockCustomXmlAttrs: (node: PMNode) => BlockCustomXmlAttrs;
export declare const readBlockSdtAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<BlockSdtAttrs>;
export declare const expectBlockSdtAttrs: (node: PMNode) => BlockSdtAttrs;
export declare const readShapeAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<ShapeAttrs>;
export declare const expectShapeAttrs: (node: PMNode) => ShapeAttrs;
export declare const readTextBoxAttrs: (node: PMNode) => ReadProseMirrorAttrsResult<TextBoxAttrs>;
export declare const expectTextBoxAttrs: (node: PMNode) => TextBoxAttrs;
export declare const readUnderlineMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<UnderlineAttrs>;
export declare const expectUnderlineMarkAttrs: (mark: Mark) => UnderlineAttrs;
export declare const readStrikeMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<StrikeAttrs>;
export declare const expectStrikeMarkAttrs: (mark: Mark) => StrikeAttrs;
export declare const readTextColorMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<TextColorAttrs>;
export declare const expectTextColorMarkAttrs: (mark: Mark) => TextColorAttrs;
export declare const readHighlightMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<HighlightAttrs>;
export declare const expectHighlightMarkAttrs: (mark: Mark) => HighlightAttrs;
export declare const readRunShadingMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<RunShadingAttrs>;
export declare const expectRunShadingMarkAttrs: (mark: Mark) => RunShadingAttrs;
export declare const readCharacterStyleMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<CharacterStyleAttrs>;
export declare const expectCharacterStyleMarkAttrs: (mark: Mark) => CharacterStyleAttrs;
export declare const readFontSizeMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<FontSizeAttrs>;
export declare const expectFontSizeMarkAttrs: (mark: Mark) => FontSizeAttrs;
export declare const readFontFamilyMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<FontFamilyAttrs>;
export declare const expectFontFamilyMarkAttrs: (mark: Mark) => FontFamilyAttrs;
export declare const readLanguageMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<LanguageAttrs>;
export declare const expectLanguageMarkAttrs: (mark: Mark) => LanguageAttrs;
export declare const readCharacterSpacingMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<CharacterSpacingAttrs>;
export declare const expectCharacterSpacingMarkAttrs: (mark: Mark) => CharacterSpacingAttrs;
export declare const readEmphasisMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<EmphasisMarkAttrs>;
export declare const expectEmphasisMarkAttrs: (mark: Mark) => EmphasisMarkAttrs;
export declare const readTextEffectMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<TextEffectAttrs>;
export declare const expectTextEffectMarkAttrs: (mark: Mark) => TextEffectAttrs;
export declare const readFootnoteRefMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<FootnoteRefAttrs>;
export declare const expectFootnoteRefMarkAttrs: (mark: Mark) => FootnoteRefAttrs;
export declare const readCommentMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<CommentAttrs>;
export declare const expectCommentMarkAttrs: (mark: Mark) => CommentAttrs;
export declare const isTrackedRevisionAncestorArray: (value: unknown) => value is readonly TrackedRevisionAncestor[];
export declare const readTrackedChangeMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<TrackedChangeMarkAttrs>;
export declare const expectTrackedChangeMarkAttrs: (mark: Mark) => TrackedChangeMarkAttrs;
export declare const readRunPropertyChangeMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<RunPropertyChangeMarkAttrs>;
export declare const expectRunPropertyChangeMarkAttrs: (mark: Mark) => RunPropertyChangeMarkAttrs;
/**
 * The identity mark's payload, field by field.
 *
 * Every field is read strictly because the mark reaches this build from three
 * places it does not control: a paste, a collaboration snapshot written by
 * another build, and a host that edited the document through the public API.
 * A remainder entry that is not a resolved name and a string value would be
 * written straight back into a `w:r` start tag.
 */
export declare const readRunIdentityMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<RunIdentityMarkAttrs>;
export declare const expectRunIdentityMarkAttrs: (mark: Mark) => RunIdentityMarkAttrs;
/**
 * A wrapper stack read from outside the editor — the DOM on paste, a stored
 * snapshot — validated layer by layer.
 */
export declare const readInlineWrapperStack: (value: unknown, path?: string) => ReadProseMirrorAttrsResult<readonly InlineWrapperLayer[]>;
export declare const readInlineWrapperMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<InlineWrapperAttrs>;
export declare const expectInlineWrapperMarkAttrs: (mark: Mark) => InlineWrapperAttrs;
export declare const readRunFormattingOverrideMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<RunFormattingOverrideAttrs>;
export declare const expectRunFormattingOverrideMarkAttrs: (mark: Mark) => RunFormattingOverrideAttrs;
export declare const readHyperlinkMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<HyperlinkAttrs>;
export declare const expectHyperlinkMarkAttrs: (mark: Mark) => HyperlinkAttrs;
type NodeAttrPatch<T extends object> = {
    [K in keyof T]?: T[K] | undefined;
};
export declare const mergeImageAttrs: (node: PMNode, patch: NodeAttrPatch<ImageAttrs>) => ImageAttrs;
export declare const mergeParagraphAttrs: (node: PMNode, patch: NodeAttrPatch<ParagraphAttrs>) => ParagraphAttrs;
export declare const mergeTableAttrs: (node: PMNode, patch: NodeAttrPatch<TableAttrs>) => TableAttrs;
export declare const mergeTableRowAttrs: (node: PMNode, patch: NodeAttrPatch<TableRowAttrs>) => TableRowAttrs;
/**
 * A command that moves a cell's width states one.
 *
 * `width` is also where the table's resolved grid width lands for a cell that
 * declares no `w:tcW`, so the save leg reads `_authoredWidth` instead. Deriving
 * it here rather than at each command keeps the two from drifting: a command
 * cannot set a width without recording that the cell now states it, and one
 * that clears the width clears the record with it.
 */
export declare const mergeTableCellAttrs: (node: PMNode, patch: NodeAttrPatch<TableCellAttrs>) => TableCellAttrs;
