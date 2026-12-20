// src/layout-bridge/convert/pageBreakSplitting.ts
import { panic } from "better-result";
import { partitionRunsAtPageBreaks } from "../../internal/pageBreakRunPartition.js";
import { nextBlockId } from "./flowConversionShared.js";
import { hasVisibleParagraphPayload } from "./paragraphConversion.js";
function paragraphFragmentAttrs(source, index, count) {
  if (!source) {
    return;
  }
  const attrs = {
    ...source,
    ...source.indent ? { indent: { ...source.indent } } : {},
    ...source.spacing ? { spacing: { ...source.spacing } } : {},
    ...source.automaticSpacing ? { automaticSpacing: { ...source.automaticSpacing } } : {},
    ...source.spacingExplicit ? { spacingExplicit: { ...source.spacingExplicit } } : {}
  };
  if (index > 0) {
    delete attrs.listMarker;
    delete attrs.listIsBullet;
    delete attrs.listMarkerFormatting;
    delete attrs.listMarkerHidden;
    delete attrs.listMarkerAlignment;
    delete attrs.listMarkerSuffix;
    delete attrs.listMarkerRevision;
    delete attrs.listMarkerSecondSlotOffsetTwips;
    delete attrs.reserveEmptyOutlineHeight;
    delete attrs.pageBreakBefore;
    delete attrs.renderedPageBreakBefore;
    if (attrs.indent) {
      delete attrs.indent.firstLine;
      delete attrs.indent.hanging;
    }
    if (attrs.spacing) {
      delete attrs.spacing.before;
    }
    if (attrs.automaticSpacing) {
      delete attrs.automaticSpacing.before;
    }
    if (attrs.spacingExplicit) {
      delete attrs.spacingExplicit.before;
    }
  }
  if (index < count - 1) {
    delete attrs.keepNext;
    delete attrs.runInWithNext;
    delete attrs.listParagraphMarkFontSize;
    if (attrs.spacing) {
      delete attrs.spacing.after;
    }
    if (attrs.automaticSpacing) {
      delete attrs.automaticSpacing.after;
    }
    if (attrs.spacingExplicit) {
      delete attrs.spacingExplicit.after;
    }
  }
  return attrs;
}
function splitParagraphAtBreaks({
  breaks,
  paragraph,
  splitPageBreakAndParagraphMark
}) {
  if (breaks.length === 0) {
    return [paragraph];
  }
  const result = [];
  let fragmentStart = paragraph.pmStart ?? breaks[0].pmStart;
  let emittedParagraph = false;
  const appendParagraph = (runs, pmStart, pmEnd) => {
    const fragment = {
      ...paragraph,
      id: emittedParagraph ? nextBlockId() : paragraph.id,
      runs,
      pmStart,
      pmEnd
    };
    if (emittedParagraph) {
      delete fragment.bookmarks;
    }
    result.push(fragment);
    emittedParagraph = true;
  };
  const partitioned = partitionRunsAtPageBreaks(paragraph.runs, breaks);
  if (partitioned.type === "overlap") {
    panic("An inline layout run overlaps an explicit break carrier");
  }
  for (const { before, pageBreak: flowBreak } of partitioned.partitions) {
    if (before.length > 0) {
      appendParagraph(before, fragmentStart, flowBreak.pmStart);
    }
    result.push(flowBreak.kind === "page" ? {
      kind: "pageBreak",
      id: nextBlockId(),
      pmStart: flowBreak.pmStart,
      pmEnd: flowBreak.pmEnd,
      ...flowBreak.trackedChange
    } : {
      kind: "columnBreak",
      id: nextBlockId(),
      pmStart: flowBreak.pmStart,
      pmEnd: flowBreak.pmEnd
    });
    fragmentStart = flowBreak.pmEnd;
  }
  const remainingRuns = partitioned.remaining;
  const lastBreak = breaks.at(-1);
  let paragraphMarkCarrier;
  if (remainingRuns.length > 0) {
    appendParagraph(remainingRuns, fragmentStart, paragraph.pmEnd ?? fragmentStart);
  } else if (paragraph.runs.length === 0 || splitPageBreakAndParagraphMark && lastBreak?.kind === "page" && lastBreak.pmEnd === (paragraph.pmEnd ?? fragmentStart) - 1) {
    appendParagraph([], fragmentStart, paragraph.pmEnd ?? fragmentStart);
    const carrier = result.at(-1);
    if (carrier?.kind === "paragraph" && !splitPageBreakAndParagraphMark && !hasVisibleParagraphPayload(carrier.attrs ?? {})) {
      carrier.attrs = { ...carrier.attrs, suppressEmptyParagraphHeight: true };
      paragraphMarkCarrier = carrier;
    }
  }
  const [first, second] = result;
  if (first?.kind === "pageBreak" && second?.kind === "paragraph" && second.runs.length > 0) {
    first.startsParagraph = true;
  }
  const fragments = result.filter((block) => block.kind === "paragraph");
  for (let index = 0;index < fragments.length; index += 1) {
    const fragment = fragments[index];
    if (!fragment) {
      continue;
    }
    const attrs = paragraphFragmentAttrs(fragment.attrs, index, fragments.length);
    if (attrs) {
      fragment.attrs = attrs;
    } else {
      delete fragment.attrs;
    }
  }
  if (paragraphMarkCarrier?.attrs) {
    paragraphMarkCarrier.attrs = withoutParagraphSpacing(paragraphMarkCarrier.attrs);
  }
  return result;
}
function withoutParagraphSpacing(source) {
  const attrs = { ...source };
  if (attrs.spacing) {
    const { before: _before, after: _after, ...lineSpacing } = attrs.spacing;
    if (Object.keys(lineSpacing).length > 0) {
      attrs.spacing = lineSpacing;
    } else {
      delete attrs.spacing;
    }
  }
  delete attrs.automaticSpacing;
  delete attrs.spacingExplicit;
  return attrs;
}
export {
  splitParagraphAtBreaks
};
