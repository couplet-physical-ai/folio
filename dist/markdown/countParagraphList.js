// src/markdown/countParagraphList.ts
import { getCachedNumberingMap } from "../docx/numberingParser.js";
import {
  BLOCK_TREE_DESCENT,
  visitBlockTreeRecords
} from "../docx/paragraphTraversal.js";
import { holdsOnlySectionMark } from "../docx/sectionMarkNumbering.js";
import { listLabelAttrsFromRendering } from "../prosemirror/listLabels.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingAttr
} from "../prosemirror/numberingAttr.js";
import { resolveParagraphList } from "../prosemirror/paragraphList.js";
var standaloneListRendering = (para) => para.listRendering;
function countParagraphList(ctx, pkg, para) {
  if (holdsOnlySectionMark(para))
    return { visibleList: undefined, label: undefined };
  const inherited = ctx.paragraphNumbering(para.formatting?.styleId);
  const inheritedReference = effectiveParagraphNumberingReference({
    numPr: undefined,
    numPrFromStyle: inherited
  });
  const sources = {
    numPr: para.formatting?.numPr,
    numPrFromStyle: para.formatting?.numPrFromStyle
  };
  const numbering = pkg?.numbering ? getCachedNumberingMap(pkg.numbering) : null;
  const resolvedList = resolveParagraphList({ ...sources, inheritedReference: inheritedReference ?? null }, numbering, standaloneListRendering(para));
  const resolvedRendering = resolvedList.kind === "marker" ? resolvedList.rendering : undefined;
  const counterAttrs = listLabelAttrsFromRendering(resolvedRendering, {
    ...sources,
    numPrFromStyle: resolvedList.kind === "none" ? undefined : inherited ?? sources.numPrFromStyle
  });
  if (sources.numPr === undefined && sources.numPrFromStyle !== undefined && inheritedReference === undefined && para.propertyChanges !== undefined && para.propertyChanges.length > 0) {
    counterAttrs.numPr = paragraphNumberingAttr({ kind: "none" });
  }
  if (para.pPrMark)
    counterAttrs.pPrMark = para.pPrMark;
  let originalList;
  if (para.propertyChanges && ctx.opts.trackedChanges !== "clean") {
    counterAttrs._propertyChanges = para.propertyChanges.map(({ previousFormatting, ...change }) => {
      if (!previousFormatting)
        return change;
      const previousInherited = ctx.paragraphNumbering(previousFormatting.styleId);
      const previousInheritedReference = effectiveParagraphNumberingReference({
        numPr: undefined,
        numPrFromStyle: previousInherited
      });
      const previousSources = {
        numPr: previousFormatting.numPr,
        numPrFromStyle: previousFormatting.numPrFromStyle
      };
      const previousList = resolveParagraphList({
        ...previousSources,
        inheritedReference: previousInheritedReference ?? null
      }, numbering);
      const previousRendering = previousList.kind === "marker" ? previousList.rendering : undefined;
      originalList ??= previousRendering;
      const previousAttrs = listLabelAttrsFromRendering(previousRendering, {
        ...previousSources,
        numPrFromStyle: previousList.kind === "none" ? undefined : previousInherited ?? previousSources.numPrFromStyle
      });
      return {
        ...change,
        previousFormatting: {
          ...previousFormatting,
          ...previousAttrs,
          ...previousAttrs.numPr === undefined ? { numPr: null } : { numPr: previousAttrs.numPr },
          ...previousAttrs.numPrFromStyle === undefined ? { numPrFromStyle: null } : { numPrFromStyle: previousAttrs.numPrFromStyle }
        }
      };
    });
  }
  const countedList = ctx.nextListLabel(counterAttrs, resolvedRendering);
  return {
    visibleList: resolvedRendering ?? (sources.numPr?.kind === "levelOnly" ? undefined : originalList),
    label: countedList.kind === "marker" ? countedList.label : undefined
  };
}
function countTextBoxLists(ctx, pkg, shape) {
  if (shape.textBody === undefined)
    return;
  visitBlockTreeRecords(shape.textBody.content, (record) => {
    if (record.type !== "paragraph")
      return BLOCK_TREE_DESCENT.descend;
    countParagraphList(ctx, pkg, record);
    return BLOCK_TREE_DESCENT.prune;
  });
}
export {
  countParagraphList,
  countTextBoxLists
};
