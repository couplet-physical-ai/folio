// src/prosemirror/extensions/markRegistry.ts
import { AllCapsExtension } from "./marks/AllCapsExtension.js";
import { BoldExtension } from "./marks/BoldExtension.js";
import { CharacterSpacingExtension } from "./marks/CharacterSpacingExtension.js";
import { CharacterStyleExtension } from "./marks/CharacterStyleExtension.js";
import { CommentExtension } from "./marks/CommentExtension.js";
import { FontFamilyExtension } from "./marks/FontFamilyExtension.js";
import { FontSizeExtension } from "./marks/FontSizeExtension.js";
import { FootnoteRefExtension } from "./marks/FootnoteRefExtension.js";
import { HiddenTextExtension } from "./marks/HiddenTextExtension.js";
import { HighlightExtension } from "./marks/HighlightExtension.js";
import { HyperlinkExtension } from "./marks/HyperlinkExtension.js";
import { HyphenElementExtension } from "./marks/HyphenElementExtension.js";
import { InlineWrapperExtension } from "./marks/InlineWrapperExtension.js";
import { ItalicExtension } from "./marks/ItalicExtension.js";
import { LanguageExtension } from "./marks/LanguageExtension.js";
import { RtlExtension } from "./marks/RtlExtension.js";
import { RunFormattingOverrideExtension } from "./marks/RunFormattingOverrideExtension.js";
import { RunIdentityExtension } from "./marks/RunIdentityExtension.js";
import { RunShadingExtension } from "./marks/RunShadingExtension.js";
import { SmallCapsExtension } from "./marks/SmallCapsExtension.js";
import { StrikeExtension } from "./marks/StrikeExtension.js";
import { SubscriptExtension } from "./marks/SubscriptExtension.js";
import { SuperscriptExtension } from "./marks/SuperscriptExtension.js";
import { TextColorExtension } from "./marks/TextColorExtension.js";
import { TextEffectExtension } from "./marks/TextEffectExtension.js";
import {
  EmbossExtension,
  EmphasisMarkExtension,
  ImprintExtension,
  TextOutlineExtension,
  TextShadowExtension
} from "./marks/TextEffectsExtensions.js";
import {
  DeletionExtension,
  InsertionExtension,
  RunPropertyChangeExtension
} from "./marks/TrackedChangeExtensions.js";
import { UnderlineExtension } from "./marks/UnderlineExtension.js";
var MARK_EXTENSIONS = {
  bold: BoldExtension,
  italic: ItalicExtension,
  underline: UnderlineExtension,
  strike: StrikeExtension,
  textColor: TextColorExtension,
  runShading: RunShadingExtension,
  highlight: HighlightExtension,
  fontSize: FontSizeExtension,
  fontFamily: FontFamilyExtension,
  language: LanguageExtension,
  superscript: SuperscriptExtension,
  subscript: SubscriptExtension,
  hyperlink: HyperlinkExtension,
  allCaps: AllCapsExtension,
  smallCaps: SmallCapsExtension,
  footnoteRef: FootnoteRefExtension,
  characterSpacing: CharacterSpacingExtension,
  emboss: EmbossExtension,
  imprint: ImprintExtension,
  hidden: HiddenTextExtension,
  textShadow: TextShadowExtension,
  emphasisMark: EmphasisMarkExtension,
  textOutline: TextOutlineExtension,
  rtl: RtlExtension,
  textEffect: TextEffectExtension,
  runFormattingOverride: RunFormattingOverrideExtension,
  characterStyle: CharacterStyleExtension,
  hyphenElement: HyphenElementExtension,
  runIdentity: RunIdentityExtension,
  comment: CommentExtension,
  insertion: InsertionExtension,
  deletion: DeletionExtension,
  runPropertyChange: RunPropertyChangeExtension,
  inlineWrapper: InlineWrapperExtension
};
var markNestingOrder = (names) => names;
var MARK_NESTING_ORDER = markNestingOrder([
  "bold",
  "italic",
  "underline",
  "strike",
  "textColor",
  "runShading",
  "highlight",
  "fontSize",
  "fontFamily",
  "language",
  "superscript",
  "subscript",
  "allCaps",
  "smallCaps",
  "footnoteRef",
  "characterSpacing",
  "emboss",
  "imprint",
  "hidden",
  "textShadow",
  "emphasisMark",
  "textOutline",
  "rtl",
  "textEffect",
  "runFormattingOverride",
  "characterStyle",
  "hyphenElement",
  "comment",
  "inlineWrapper",
  "insertion",
  "deletion",
  "hyperlink",
  "runPropertyChange",
  "runIdentity"
]);
export {
  MARK_EXTENSIONS,
  MARK_NESTING_ORDER
};
