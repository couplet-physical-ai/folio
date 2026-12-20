// src/prosemirror/paragraphList.ts
import { panic } from "better-result";
import {
  levelShowsMarker,
  numberingLevelHasMarkerSlot,
  paragraphNumberingReference,
  resolveNumberingLevel
} from "@stll/docx-core/model";
import {
  computeListRendering
} from "../docx/numberingParser.js";
import {
  effectiveParagraphNumbering
} from "./numberingAttr.js";
var standaloneList = (reference, rendering, source) => rendering.markerHidden === true || rendering.marker.trim().length === 0 && ((rendering.markerTemplate ?? rendering.marker) !== "" || !numberingLevelHasMarkerSlot({ numFmt: rendering.numFmt ?? "decimal" }, rendering.isLegal)) ? {
  kind: "markerless",
  reference,
  source,
  rendering,
  reason: "markerHiddenOrBlank"
} : { kind: "marker", reference, source, rendering };
var resolveParagraphList = (sources, numbering, standaloneRendering) => {
  const resolved = effectiveParagraphNumbering({
    numPr: sources.numPr,
    numPrFromStyle: sources.inheritedReference === undefined ? sources.numPrFromStyle : sources.inheritedReference ?? undefined
  });
  const projectionStandsIn = numbering === null && standaloneRendering !== undefined && sources.numPr?.kind !== "none";
  switch (resolved.kind) {
    case "none": {
      if (projectionStandsIn) {
        const reference = paragraphNumberingReference({
          numId: standaloneRendering.numId,
          ilvl: standaloneRendering.level
        });
        return standaloneList(reference, standaloneRendering, "projection");
      }
      return { kind: "none" };
    }
    case "reference": {
      const reference = resolved;
      if (numbering === null) {
        return standaloneRendering === undefined ? {
          kind: "markerless",
          reference,
          source: "authored",
          reason: "noNumbering"
        } : standaloneList(reference, standaloneRendering, "authored");
      }
      const resolution = resolveNumberingLevel(numbering.definitions, reference.numId, reference.ilvl);
      if (resolution.kind === "undefined") {
        return {
          kind: "markerless",
          reference,
          source: "authored",
          reason: resolution.reason
        };
      }
      if (!levelShowsMarker(numbering.definitions, reference.numId, reference.ilvl)) {
        const rendering = computeListRendering(reference, numbering);
        return {
          kind: "markerless",
          reference,
          source: "authored",
          reason: "markerHiddenOrBlank",
          ...rendering === null ? {} : { rendering }
        };
      }
      const rendering = computeListRendering(reference, numbering);
      return rendering === null ? {
        kind: "markerless",
        reference,
        source: "authored",
        reason: "markerHiddenOrBlank"
      } : { kind: "marker", reference, source: "authored", rendering };
    }
    default: {
      const unhandled = resolved;
      return panic(`Unhandled paragraph numbering ${JSON.stringify(unhandled)}`);
    }
  }
};
export {
  resolveParagraphList
};
