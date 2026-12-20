// src/layout-bridge/convert/paragraphRuns.ts
import {
  projectMathLayout,
  sharedMathRunFontSize
} from "../../docx/mathToMathml.js";
import { fieldFormulaFromCode } from "../../fields/formulaField.js";
import { getFontAlternate } from "../../fonts/fontAlternates.js";
import { hasAutomaticTextSpacingCandidates } from "../../layout-engine/measure/automaticTextSpacing.js";
import {
  expectFieldAttrs,
  expectHardBreakAttrs,
  expectImageAttrs,
  expectMathAttrs,
  expectParagraphAttrs,
  expectPreservedXmlAttrs,
  expectSymbolAttrs
} from "../../prosemirror/attrs/index.js";
import { directionIsRtl } from "../../prosemirror/paragraphDirection.js";
import {
  displayOoxmlSymbolCharacter,
  displayOoxmlSymbolText
} from "../../utils/ooxmlSymbol.js";
import { isInlinePictureRun } from "../../utils/paragraphInlineLayout.js";
import { tableOfContentsStyleLevel } from "../../utils/tableOfContentsStyle.js";
import { halfPointsToPixels } from "../../utils/units.js";
import {
  buildImageRun,
  constrainImageToPage,
  hasPaintableImageSource,
  hasRelationshipBackedImageBox
} from "./imageConversion.js";
import {
  applyCharacterStyleToggleFormatting,
  markDefaultBlackTextColorSource,
  mergeRunFormatting
} from "./runFormattingMerge.js";
import { extractRunFormatting } from "./runMarkFormatting.js";
import { paragraphRunDefaults } from "./textFormattingConversion.js";
function stripTocHyperlinkStyle(formatting) {
  if (!formatting.hyperlink) {
    return;
  }
  formatting.hyperlink.noDefaultStyle = true;
  delete formatting.color;
  delete formatting.underline;
}
var isTrackedRunMark = ({ type }) => type.name === "insertion" || type.name === "deletion";
var mergeProjectedInlineMarks = (inheritedMarks, ownMarks) => {
  if (inheritedMarks.length === 0) {
    return ownMarks;
  }
  const ownMarkTypes = new Set(ownMarks.map(({ type }) => type));
  const hasOwnTrackedMark = ownMarks.some(isTrackedRunMark);
  return [
    ...inheritedMarks.filter((mark) => !ownMarkTypes.has(mark.type) && !(hasOwnTrackedMark && isTrackedRunMark(mark))),
    ...ownMarks
  ];
};
function paragraphToRuns(node, startPos, _options, flowBreaks) {
  const runs = [];
  const offset = startPos + 1;
  const theme = _options.theme;
  const fontAlternates = _options.fontAlternates;
  const pmAttrs = expectParagraphAttrs(node);
  const hasAutomaticSpacingCandidates = hasAutomaticTextSpacingCandidates(node.textContent);
  const paraDefaults = paragraphRunDefaults(pmAttrs, theme, fontAlternates);
  const paragraphStyleId = pmAttrs.styleId;
  const inTocParagraph = pmAttrs._tableOfContentsLevel !== undefined || tableOfContentsStyleLevel({ styleId: paragraphStyleId }) !== undefined;
  let leadingRenderedPageBreakPending = pmAttrs.renderedPageBreakBefore === true;
  function pushRunsForChild({
    child,
    childPos,
    inheritedMarks = [],
    source
  }) {
    if (child.type.name === "bookmarkBoundary") {
      return;
    }
    if (child.type.name === "renderedPageBreak") {
      if (leadingRenderedPageBreakPending) {
        leadingRenderedPageBreakPending = false;
        return;
      }
      runs.push({
        kind: "renderedPageBreak",
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize
      });
      return;
    }
    const projectedMarks = mergeProjectedInlineMarks(inheritedMarks, child.marks);
    const effectiveMarks = _options.showCommentHighlights === false ? projectedMarks.filter((mark) => mark.type.name !== "comment") : projectedMarks;
    if (child.type.name === "pageBreakRun") {
      const trackedChange = extractRunFormatting(effectiveMarks, theme, fontAlternates);
      if (trackedChange.isDeletion) {
        runs.push({
          kind: "text",
          text: "",
          isDeletion: true,
          ...trackedChange.changeAuthor !== undefined ? { changeAuthor: trackedChange.changeAuthor } : {},
          ...trackedChange.changeDate !== undefined ? { changeDate: trackedChange.changeDate } : {},
          ...trackedChange.changeRevisionId !== undefined ? { changeRevisionId: trackedChange.changeRevisionId } : {},
          ...trackedChange.isSuggestion === true ? { isSuggestion: true } : {},
          ...trackedChange.suggestionId !== undefined ? { suggestionId: trackedChange.suggestionId } : {},
          pmStart: childPos,
          pmEnd: childPos + child.nodeSize
        });
        return;
      }
      flowBreaks?.push({
        kind: "page",
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize,
        ...trackedChange.isInsertion ? {
          trackedChange: {
            isInsertion: true,
            ...trackedChange.changeAuthor !== undefined ? { changeAuthor: trackedChange.changeAuthor } : {},
            ...trackedChange.changeDate !== undefined ? { changeDate: trackedChange.changeDate } : {},
            ...trackedChange.changeRevisionId !== undefined ? { changeRevisionId: trackedChange.changeRevisionId } : {},
            ...trackedChange.isSuggestion === true ? { isSuggestion: true } : {},
            ...trackedChange.suggestionId !== undefined ? { suggestionId: trackedChange.suggestionId } : {}
          }
        } : {}
      });
      return;
    }
    if (child.type.name !== "sdt") {
      leadingRenderedPageBreakPending = false;
    }
    if (child.isText && child.text) {
      const formatting = extractRunFormatting(effectiveMarks, theme, fontAlternates);
      applyCharacterStyleToggleFormatting({
        formatting,
        marks: effectiveMarks,
        paragraphFormatting: pmAttrs.defaultTextFormatting,
        styleResolver: _options.styleResolver
      });
      if (inTocParagraph) {
        stripTocHyperlinkStyle(formatting);
      }
      const mergedFormatting = mergeRunFormatting(paraDefaults, formatting);
      const run = {
        kind: "text",
        text: displayOoxmlSymbolText(mergedFormatting.fontFamily, child.text),
        ...mergedFormatting,
        ...source === "literal" && !directionIsRtl(pmAttrs.direction) && hasAutomaticSpacingCandidates ? {
          automaticTextSpacing: {
            latin: pmAttrs.autoSpaceDE !== false,
            numbers: pmAttrs.autoSpaceDN !== false
          }
        } : {},
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize
      };
      runs.push(run);
      return;
    }
    if (child.type.name === "symbol") {
      const attrs = expectSymbolAttrs(child);
      const text = displayOoxmlSymbolCharacter(attrs.font, attrs.char);
      if (text === null) {
        return;
      }
      const formatting = extractRunFormatting(effectiveMarks, theme, fontAlternates);
      applyCharacterStyleToggleFormatting({
        formatting,
        marks: effectiveMarks,
        paragraphFormatting: pmAttrs.defaultTextFormatting,
        styleResolver: _options.styleResolver
      });
      if (inTocParagraph) {
        stripTocHyperlinkStyle(formatting);
      }
      const alternateFontFamily = getFontAlternate(attrs.font, fontAlternates);
      formatting.fontFamily = attrs.font;
      if (alternateFontFamily) {
        formatting.alternateFontFamily = alternateFontFamily;
      }
      runs.push({
        kind: "text",
        text,
        ...mergeRunFormatting(paraDefaults, formatting),
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize
      });
      return;
    }
    if (child.type.name === "preservedXml" || child.type.name === "noteMarker") {
      const text = child.type.name === "noteMarker" ? _options.noteReferenceMarkText ?? "" : expectPreservedXmlAttrs(child).text;
      if (text === "") {
        return;
      }
      const formatting = extractRunFormatting(effectiveMarks, theme, fontAlternates);
      applyCharacterStyleToggleFormatting({
        formatting,
        marks: effectiveMarks,
        paragraphFormatting: pmAttrs.defaultTextFormatting,
        styleResolver: _options.styleResolver
      });
      runs.push({
        kind: "text",
        text,
        ...mergeRunFormatting(paraDefaults, formatting),
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize
      });
      return;
    }
    if (child.type.name === "hardBreak") {
      if (expectHardBreakAttrs(child).breakType === "column") {
        if (_options.paragraphContext === "tableCell") {
          return;
        }
        if (flowBreaks && !extractRunFormatting(effectiveMarks, theme, fontAlternates).isDeletion) {
          flowBreaks.push({
            kind: "column",
            pmStart: childPos,
            pmEnd: childPos + child.nodeSize
          });
          return;
        }
      }
      runs.push({
        kind: "lineBreak",
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize
      });
      return;
    }
    if (child.type.name === "tab") {
      const formatting = extractRunFormatting(effectiveMarks, theme, fontAlternates);
      applyCharacterStyleToggleFormatting({
        formatting,
        marks: effectiveMarks,
        paragraphFormatting: pmAttrs.defaultTextFormatting,
        styleResolver: _options.styleResolver
      });
      const run = {
        kind: "tab",
        ...mergeRunFormatting(paraDefaults, formatting),
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize
      };
      runs.push(run);
      return;
    }
    if (child.type.name === "image") {
      const attrs = expectImageAttrs(child);
      if (!hasPaintableImageSource(attrs) && !hasRelationshipBackedImageBox(attrs)) {
        return;
      }
      const constrained = constrainImageToPage(attrs.width ?? 100, attrs.height ?? 100, _options.pageContentHeight);
      const imageRunFormatting = extractRunFormatting(effectiveMarks, theme, fontAlternates);
      const run = buildImageRun(attrs, constrained, childPos, childPos + child.nodeSize, imageRunFormatting, _options.forceAnchorLayoutInCell);
      if (!isInlinePictureRun(run)) {
        runs.push(run);
        return;
      }
      const authored = attrs._docxRunFormatting;
      const positionHalfPoints = authored?.position ?? _options.styleResolver.getRunStyleOwnProperties(authored?.styleId)?.position;
      const baselineOffsetPx = imageRunFormatting.positionPx ?? (positionHalfPoints === undefined ? paraDefaults.positionPx : halfPointsToPixels(positionHalfPoints));
      const layoutImage = baselineOffsetPx ? { ...run, baselineOffsetPx } : run;
      runs.push(layoutImage);
      return;
    }
    if (child.type.name === "structuredField") {
      let containsLayoutBreak = false;
      child.descendants((descendant) => {
        if (descendant.type.name === "pageBreakRun" || descendant.type.name === "hardBreak") {
          containsLayoutBreak = true;
          return false;
        }
        return true;
      });
      if (containsLayoutBreak) {
        const fieldContentStart = childPos + 1;
        child.forEach((fieldChild, fieldChildOffset) => {
          pushRunsForChild({
            child: fieldChild,
            childPos: fieldContentStart + fieldChildOffset,
            inheritedMarks: effectiveMarks,
            source: "field-result"
          });
        });
        return;
      }
    }
    if (child.type.name === "field" || child.type.name === "structuredField") {
      const attrs = expectFieldAttrs(child);
      const ft = attrs.fieldType;
      let mappedType = "OTHER";
      if (ft === "PAGE") {
        mappedType = "PAGE";
      } else if (ft === "NUMPAGES") {
        mappedType = "NUMPAGES";
      } else if (ft === "DATE") {
        mappedType = "DATE";
      } else if (ft === "TIME") {
        mappedType = "TIME";
      }
      const extractedFieldFormatting = extractRunFormatting(effectiveMarks, theme, fontAlternates);
      applyCharacterStyleToggleFormatting({
        formatting: extractedFieldFormatting,
        marks: effectiveMarks,
        paragraphFormatting: pmAttrs.defaultTextFormatting,
        styleResolver: _options.styleResolver
      });
      if (inTocParagraph) {
        stripTocHyperlinkStyle(extractedFieldFormatting);
      }
      const fieldFormatting = markDefaultBlackTextColorSource(extractedFieldFormatting, paraDefaults);
      const formula = attrs.instruction.trimStart().startsWith("=") && attrs._docxFieldCode?.instruction === attrs.instruction ? fieldFormulaFromCode(attrs._docxFieldCode.runs) : undefined;
      const run = {
        kind: "field",
        fieldType: mappedType,
        instruction: attrs.instruction,
        ...formula === undefined ? {} : { formula },
        fallback: _options.numberedRefResults?.get(child) ?? attrs.displayText ?? "",
        ...attrs.fieldResultIsFallback === true ? { resultShape: "checkbox" } : {},
        ...attrs.fldLock ? { fldLock: true } : {},
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize,
        ...fieldFormatting
      };
      runs.push(run);
      return;
    }
    if (child.type.name === "math") {
      const attrs = expectMathAttrs(child);
      const plainText = attrs.plainText || "[equation]";
      const mathFormatting = extractRunFormatting(effectiveMarks, theme, fontAlternates);
      const fontSize = sharedMathRunFontSize(attrs.ommlXml) ?? mathFormatting.fontSize ?? paraDefaults.fontSize;
      runs.push({
        kind: "math",
        display: attrs.display ?? "inline",
        ommlXml: attrs.ommlXml,
        plainText,
        mathLayout: _options.mathPresentation === "plain-text" ? undefined : projectMathLayout(attrs.ommlXml),
        italic: true,
        fontFamily: mathFormatting.fontFamily ?? "Cambria Math",
        ...fontSize === undefined ? {} : { fontSize },
        pmStart: childPos,
        pmEnd: childPos + child.nodeSize
      });
      return;
    }
    if (child.type.name === "sdt") {
      const sdtInnerOffset = childPos + 1;
      child.forEach((sdtChild, sdtChildOffset) => {
        pushRunsForChild({
          child: sdtChild,
          childPos: sdtInnerOffset + sdtChildOffset,
          inheritedMarks: effectiveMarks,
          source
        });
      });
    }
  }
  node.forEach((child, childOffset) => {
    pushRunsForChild({
      child,
      childPos: offset + childOffset,
      source: "literal"
    });
  });
  const { defaultFont, defaultSize } = _options;
  if (defaultFont !== undefined || defaultSize !== undefined) {
    for (const run of runs) {
      switch (run.kind) {
        case "text":
        case "tab":
        case "renderedPageBreak":
        case "field":
        case "math":
          if (defaultFont !== undefined) {
            run.fontFamily ??= defaultFont;
          }
          if (defaultSize !== undefined) {
            run.fontSize ??= defaultSize;
          }
          break;
        case "image":
        case "lineBreak":
          break;
        default:
      }
    }
  }
  return runs;
}
export {
  paragraphToRuns
};
