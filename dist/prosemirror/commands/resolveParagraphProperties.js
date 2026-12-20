// src/prosemirror/commands/resolveParagraphProperties.ts
import { sectionRejectProperties } from "@stll/docx-core/ops";
import { resolveParagraphNumbering } from "../../docx/numberingReference.js";
import { expectParagraphAttrs } from "../attrs/index.js";
import { rejectedListRenderingPatch } from "../listRendering.js";
import {
  effectiveParagraphNumbering,
  paragraphNumberingAttr,
  paragraphNumberingSourcesFromBoundary
} from "../numberingAttr.js";
import { paragraphIndentationFromFormatting } from "../paragraphIndentation.js";
import {
  resolveParagraphInheritedRunFormatting
} from "../runStyleFormatting.js";
import { resolveParagraphDefaultTextFormatting } from "../styles/paragraphStyleCascade.js";
import { listIndentationProvenancePatch } from "../styles/resolvedStyleAttrs.js";
import {
  paragraphRejectAttrPatch,
  paragraphRejectOriginalFormatting,
  removeParagraphPropertyChanges
} from "./propertyChangeScope.js";
var resolveParagraphChangeAttrs = ({
  node,
  boundaryCovered,
  mode,
  revisionSet,
  styleResolver,
  numbering
}) => {
  let nextAttrs = null;
  const propertyChanges = expectParagraphAttrs(node)._propertyChanges;
  if (Array.isArray(propertyChanges) && propertyChanges.length > 0 && boundaryCovered) {
    const matchesPropertyChange = (change) => revisionSet === null || revisionSet.has(change.info.id);
    if (propertyChanges.some(matchesPropertyChange)) {
      const rejection = mode === "reject" ? removeParagraphPropertyChanges(propertyChanges, matchesPropertyChange) : null;
      let remaining;
      if (rejection === null) {
        remaining = propertyChanges.filter((change) => !matchesPropertyChange(change));
      } else if (rejection.type === "unchanged") {
        remaining = propertyChanges;
      } else {
        remaining = rejection.remaining;
      }
      nextAttrs = {
        ...node.attrs,
        _propertyChanges: remaining.length > 0 ? remaining : null
      };
      if (rejection?.type === "restore-previous") {
        const currentAttrs = expectParagraphAttrs(node);
        const inheritedAlignment = currentAttrs.alignmentFromStyle;
        const restoredStyleId = rejection.previousFormatting?.styleId ?? undefined;
        const sameStyle = restoredStyleId === (currentAttrs.styleId ?? undefined);
        let previousFormattingFromStyle = sameStyle ? currentAttrs._styleResolvedFormatting : undefined;
        if (styleResolver) {
          previousFormattingFromStyle = styleResolver.resolveParagraphStyle(restoredStyleId).paragraphFormatting;
        } else if (inheritedAlignment !== undefined) {
          previousFormattingFromStyle = {
            ...previousFormattingFromStyle,
            alignment: inheritedAlignment
          };
        }
        let styleNumbering = previousFormattingFromStyle?.numPr;
        if (!styleResolver && sameStyle) {
          styleNumbering = currentAttrs.numPrFromStyle ?? undefined;
        }
        const inheritedNumbering = styleNumbering == null ? null : paragraphNumberingAttr(resolveParagraphNumbering(styleNumbering));
        const recordedNumbering = rejection.previousFormatting?.numPr;
        const restoredNumPrFromStyle = recordedNumbering?.kind === "reference" || recordedNumbering?.kind === "none" ? null : inheritedNumbering;
        const effectiveNumbering = effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
          numPr: recordedNumbering,
          numPrFromStyle: restoredNumPrFromStyle
        }));
        const restoredNumbering = effectiveNumbering === undefined ? null : paragraphNumberingAttr(effectiveNumbering);
        const restoredFormatting = paragraphRejectOriginalFormatting(rejection.previousFormatting, node.attrs["_originalFormatting"]);
        const indentation = listIndentationProvenancePatch({
          direct: paragraphIndentationFromFormatting(restoredFormatting ?? undefined),
          styleFormatting: previousFormattingFromStyle,
          numberingSource: recordedNumbering?.kind === "reference" ? "paragraph" : "style",
          numPr: restoredNumbering?.kind === "reference" ? {
            numId: restoredNumbering.numId,
            ilvl: restoredNumbering.ilvl ?? 0
          } : undefined,
          numbering
        });
        const inheritedFormatting = {
          ...previousFormattingFromStyle,
          ...indentation._resolvedFormatting
        };
        Object.assign(nextAttrs, paragraphRejectAttrPatch(rejection.previousFormatting, inheritedFormatting), rejectedListRenderingPatch({
          current: expectParagraphAttrs(node),
          previousFormatting: rejection.previousFormatting,
          numbering,
          restoredNumbering
        }), {
          numPr: recordedNumbering ?? null,
          numPrFromStyle: restoredNumPrFromStyle
        });
        Object.assign(nextAttrs, indentation);
        nextAttrs["_originalFormatting"] = restoredFormatting;
        if (styleResolver) {
          const styleId = rejection.previousFormatting?.styleId;
          nextAttrs["defaultTextFormatting"] = (node.content.size === 0 ? resolveParagraphDefaultTextFormatting(styleId, restoredFormatting ?? undefined, styleResolver) : resolveParagraphInheritedRunFormatting({
            styleId,
            tableRunFormatting: expectParagraphAttrs(node)._tableRunFormatting,
            styleResolver
          }).inheritedFormatting) ?? null;
        }
      }
    }
  }
  const sectionProperties = expectParagraphAttrs(node)._sectionProperties;
  const sectionChanges = sectionProperties?.propertyChanges;
  if (sectionProperties && Array.isArray(sectionChanges) && sectionChanges.length > 0 && boundaryCovered) {
    const matches = sectionChanges.filter((c) => revisionSet === null || c.info && revisionSet.has(c.info.id));
    if (matches.length > 0) {
      const remaining = sectionChanges.filter((c) => revisionSet !== null && (!c.info || !revisionSet.has(c.info.id)));
      let restored = { ...sectionProperties };
      if (mode === "reject") {
        for (const change of matches.toReversed()) {
          restored = sectionRejectProperties({
            live: restored,
            previousProperties: change.previousProperties,
            previousReferences: change.previousReferences
          });
        }
      }
      delete restored.propertyChanges;
      if (remaining.length > 0) {
        restored.propertyChanges = remaining;
      }
      nextAttrs = nextAttrs ?? { ...node.attrs };
      nextAttrs["_sectionProperties"] = mode === "reject" && Object.keys(restored).length === 0 ? null : restored;
    }
  }
  return nextAttrs;
};
export {
  resolveParagraphChangeAttrs
};
