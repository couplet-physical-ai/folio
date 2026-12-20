/**
 * ProseMirror Schema for DOCX Editor
 *
 * Singleton ExtensionManager that builds the schema and initializes runtime.
 * Legacy code imports `schema` and commands from here; new code should use
 * ExtensionManager directly.
 */
import type { Schema } from "prosemirror-model";
import { ExtensionManager } from "../extensions/ExtensionManager.js";
export type { HardBreakAttrs, PageBreakRunAttrs, TabAttrs, SymbolAttrs, PreservedXmlAttrs, PreservedXmlLevel, PreservedBlockAttrs, BookmarkBoundaryAttrs, ParagraphAttrs, ParagraphPropertyChangeAttrs, FieldAttrs, ImageAttrs, ImagePositionAttrs, MathAttrs, SdtAttrs, BlockSdtAttrs, BlockCustomXmlAttrs, ShapeAttrs, TableAttrs, TableRowAttrs, TableCellAttrs, TextBoxAttrs, } from "./nodes.js";
export type { CharacterStyleAttrs, TextColorAttrs, UnderlineAttrs, StrikeAttrs, FontSizeAttrs, FontFamilyAttrs, LanguageAttrs, HighlightAttrs, CharacterSpacingAttrs, EmphasisMarkAttrs, TextEffectAttrs, FootnoteRefAttrs, CommentAttrs, InlineWrapperAttrs, InlineWrapperKind, InlineWrapperLayer, TrackedChangeMarkAttrs, TrackedRevisionAncestor, RunPropertyChangeMarkAttrs, RunIdentityMarkAttrs, RunFormattingOverrideAttrs, RunShadingAttrs, HyperlinkAttrs, } from "./marks.js";
export declare const singletonManager: ExtensionManager;
export declare const schema: Schema;
/**
 * Export types for convenience
 */
export type DocxSchema = typeof schema;
export type DocxNode = ReturnType<typeof schema.node>;
export type DocxMark = ReturnType<typeof schema.mark>;
