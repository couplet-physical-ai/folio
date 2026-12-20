// src/docx/parserEnums.ts
import * as v from "valibot";
import {
  CONDITIONAL_STYLE_TYPE_VALUES,
  EMPHASIS_MARK_VALUES,
  FIELD_TYPE_VALUES,
  FLOATING_TABLE_X_SPEC_VALUES,
  FLOATING_TABLE_Y_SPEC_VALUES,
  FONT_HINT_VALUES,
  FONT_THEME_VALUES,
  FRAME_WRAP_VALUES,
  FRAME_X_ALIGN_VALUES,
  FRAME_Y_ALIGN_VALUES,
  HIGHLIGHT_COLOR_VALUES,
  IMAGE_HORIZONTAL_ALIGNMENT_VALUES,
  IMAGE_HORIZONTAL_RELATIVE_TO_VALUES,
  IMAGE_VERTICAL_ALIGNMENT_VALUES,
  IMAGE_VERTICAL_RELATIVE_TO_VALUES,
  IMAGE_WRAP_TEXT_VALUES,
  LEVEL_SUFFIX_VALUES,
  LINE_SPACING_RULE_VALUES,
  NUMBER_FORMAT_VALUES,
  PARAGRAPH_ALIGNMENT_VALUES,
  POSITIONAL_TAB_ALIGNMENT_VALUES,
  POSITIONAL_TAB_LEADER_VALUES,
  POSITIONAL_TAB_RELATIVE_TO_VALUES,
  SDT_LOCK_VALUES,
  SHADING_PATTERN_VALUES,
  SHAPE_TYPE_VALUES,
  STYLE_TYPE_VALUES,
  TAB_LEADER_VALUES,
  TAB_STOP_ALIGNMENT_VALUES,
  TABLE_JUSTIFICATION_VALUES,
  TABLE_ROW_HEIGHT_RULE_VALUES,
  TABLE_WIDTH_TYPE_VALUES,
  TEXT_DIRECTION_VALUES,
  TEXT_EFFECT_VALUES,
  UNDERLINE_STYLE_VALUES
} from "../types/documentEnumValues.js";
var narrowEnum = (value, schema) => {
  if (value === null || value === undefined) {
    return;
  }
  const result = v.safeParse(schema, value);
  return result.success ? result.output : undefined;
};
var UnderlineStyleSchema = v.picklist(UNDERLINE_STYLE_VALUES);
var HighlightColorSchema = v.picklist(HIGHLIGHT_COLOR_VALUES);
var TextEffectSchema = v.picklist(TEXT_EFFECT_VALUES);
var EmphasisMarkSchema = v.picklist(EMPHASIS_MARK_VALUES);
var FontThemeSchema = v.picklist(FONT_THEME_VALUES);
var FontHintSchema = v.picklist(FONT_HINT_VALUES);
var ParagraphAlignmentSchema = v.picklist(PARAGRAPH_ALIGNMENT_VALUES);
var LineSpacingRuleSchema = v.picklist(LINE_SPACING_RULE_VALUES);
var TabStopAlignmentSchema = v.picklist(TAB_STOP_ALIGNMENT_VALUES);
var TabLeaderSchema = v.picklist(TAB_LEADER_VALUES);
var PositionalTabRelativeToSchema = v.picklist(POSITIONAL_TAB_RELATIVE_TO_VALUES);
var PositionalTabAlignmentSchema = v.picklist(POSITIONAL_TAB_ALIGNMENT_VALUES);
var PositionalTabLeaderSchema = v.picklist(POSITIONAL_TAB_LEADER_VALUES);
var FrameXAlignSchema = v.picklist(FRAME_X_ALIGN_VALUES);
var FrameYAlignSchema = v.picklist(FRAME_Y_ALIGN_VALUES);
var FrameWrapSchema = v.picklist(FRAME_WRAP_VALUES);
var SdtLockSchema = v.picklist(SDT_LOCK_VALUES);
var FieldTypeSchema = v.picklist(FIELD_TYPE_VALUES);
var StyleTypeSchema = v.picklist(STYLE_TYPE_VALUES);
var ConditionalStyleTypeSchema = v.picklist(CONDITIONAL_STYLE_TYPE_VALUES);
var TableAlignmentSchema = v.picklist(TABLE_JUSTIFICATION_VALUES);
var TableWidthTypeSchema = v.picklist(TABLE_WIDTH_TYPE_VALUES);
var TableRowHeightRuleSchema = v.picklist(TABLE_ROW_HEIGHT_RULE_VALUES);
var TextDirectionSchema = v.picklist(TEXT_DIRECTION_VALUES);
var ShadingPatternSchema = v.picklist(SHADING_PATTERN_VALUES);
var FloatingTableXSpecSchema = v.picklist(FLOATING_TABLE_X_SPEC_VALUES);
var FloatingTableYSpecSchema = v.picklist(FLOATING_TABLE_Y_SPEC_VALUES);
var ImageHorizontalRelativeToSchema = v.picklist(IMAGE_HORIZONTAL_RELATIVE_TO_VALUES);
var ImageHorizontalAlignmentSchema = v.picklist(IMAGE_HORIZONTAL_ALIGNMENT_VALUES);
var ImageVerticalRelativeToSchema = v.picklist(IMAGE_VERTICAL_RELATIVE_TO_VALUES);
var ImageVerticalAlignmentSchema = v.picklist(IMAGE_VERTICAL_ALIGNMENT_VALUES);
var ImageWrapTextSchema = v.picklist(IMAGE_WRAP_TEXT_VALUES);
var ShapeTypeSchema = v.picklist(SHAPE_TYPE_VALUES);
var NumberFormatSchema = v.picklist(NUMBER_FORMAT_VALUES);
var LevelSuffixSchema = v.picklist(LEVEL_SUFFIX_VALUES);
export {
  ConditionalStyleTypeSchema,
  EmphasisMarkSchema,
  FieldTypeSchema,
  FloatingTableXSpecSchema,
  FloatingTableYSpecSchema,
  FontHintSchema,
  FontThemeSchema,
  FrameWrapSchema,
  FrameXAlignSchema,
  FrameYAlignSchema,
  HighlightColorSchema,
  ImageHorizontalAlignmentSchema,
  ImageHorizontalRelativeToSchema,
  ImageVerticalAlignmentSchema,
  ImageVerticalRelativeToSchema,
  ImageWrapTextSchema,
  LevelSuffixSchema,
  LineSpacingRuleSchema,
  NumberFormatSchema,
  ParagraphAlignmentSchema,
  PositionalTabAlignmentSchema,
  PositionalTabLeaderSchema,
  PositionalTabRelativeToSchema,
  SdtLockSchema,
  ShadingPatternSchema,
  ShapeTypeSchema,
  StyleTypeSchema,
  TabLeaderSchema,
  TabStopAlignmentSchema,
  TableAlignmentSchema,
  TableRowHeightRuleSchema,
  TableWidthTypeSchema,
  TextDirectionSchema,
  TextEffectSchema,
  UnderlineStyleSchema,
  narrowEnum
};
