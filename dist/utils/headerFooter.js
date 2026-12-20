// src/utils/headerFooter.ts
import { clearHeaderFooterVerbatimXml } from "../docx/headerFooterVerbatim.js";
var EMPTY_RESOLUTION = {
  headerContent: null,
  footerContent: null,
  firstPageHeaderContent: null,
  firstPageFooterContent: null,
  hasTitlePg: false,
  activeHeaderRId: null,
  activeFooterRId: null,
  activeFirstHeaderRId: null,
  activeFirstFooterRId: null
};
var resolveHeaderFooterContent = (pkg) => {
  if (!pkg) {
    return EMPTY_RESOLUTION;
  }
  const finalProps = pkg.document.finalSectionProperties;
  const sections = pkg.document.sections;
  const headers = pkg.headers;
  const footers = pkg.footers;
  const allSectionProps = [];
  if (sections) {
    for (const s of sections) {
      allSectionProps.push(s.properties);
    }
  } else if (finalProps) {
    allSectionProps.push(finalProps);
  }
  let header = null;
  let footer = null;
  let firstHeader = null;
  let firstFooter = null;
  let titlePg = false;
  let resolvedHeaderRId = null;
  let resolvedFooterRId = null;
  let resolvedFirstHeaderRId = null;
  let resolvedFirstFooterRId = null;
  if (headers) {
    let primaryHeaderFromTitleSection = null;
    let primaryHeaderRId = null;
    let lastHeader = null;
    let lastHeaderRId = null;
    for (const sp of allSectionProps) {
      if (!sp.headerReferences) {
        continue;
      }
      const defaultRef = sp.headerReferences.find((r) => r.type === "default");
      if (!defaultRef?.rId) {
        continue;
      }
      const candidate = headers.get(defaultRef.rId);
      if (!candidate) {
        continue;
      }
      lastHeader = candidate;
      lastHeaderRId = defaultRef.rId;
      const hasFirstRef = sp.titlePg === true && sp.headerReferences.some((r) => r.type === "first");
      if (hasFirstRef && !primaryHeaderFromTitleSection) {
        primaryHeaderFromTitleSection = candidate;
        primaryHeaderRId = defaultRef.rId;
      }
    }
    header = primaryHeaderFromTitleSection ?? lastHeader ?? header;
    resolvedHeaderRId = primaryHeaderRId ?? lastHeaderRId;
  }
  if (footers) {
    let primaryFooterFromTitleSection = null;
    let primaryFooterRId = null;
    let lastFooter = null;
    let lastFooterRId = null;
    for (const sp of allSectionProps) {
      if (!sp.footerReferences) {
        continue;
      }
      const defaultRef = sp.footerReferences.find((r) => r.type === "default");
      if (!defaultRef?.rId) {
        continue;
      }
      const candidate = footers.get(defaultRef.rId);
      if (!candidate) {
        continue;
      }
      lastFooter = candidate;
      lastFooterRId = defaultRef.rId;
      const hasFirstRef = sp.titlePg === true && sp.footerReferences.some((r) => r.type === "first");
      if (hasFirstRef && !primaryFooterFromTitleSection) {
        primaryFooterFromTitleSection = candidate;
        primaryFooterRId = defaultRef.rId;
      }
    }
    footer = primaryFooterFromTitleSection ?? lastFooter ?? footer;
    resolvedFooterRId = primaryFooterRId ?? lastFooterRId;
  }
  for (const sp of allSectionProps) {
    if (sp.titlePg) {
      titlePg = true;
      if (headers && sp.headerReferences) {
        const firstRef = sp.headerReferences.find((r) => r.type === "first");
        if (firstRef?.rId) {
          firstHeader = headers.get(firstRef.rId) ?? null;
          resolvedFirstHeaderRId = firstRef.rId;
        }
      }
      if (footers && sp.footerReferences) {
        const firstRef = sp.footerReferences.find((r) => r.type === "first");
        if (firstRef?.rId) {
          firstFooter = footers.get(firstRef.rId) ?? null;
          resolvedFirstFooterRId = firstRef.rId;
        }
      }
      break;
    }
  }
  if (!titlePg && headers) {
    const refs = finalProps?.headerReferences;
    const firstRef = refs?.find((r) => r.type === "first");
    if (firstRef?.rId) {
      firstHeader = headers.get(firstRef.rId) ?? null;
      resolvedFirstHeaderRId = firstRef.rId;
    }
  }
  if (!titlePg && footers) {
    const refs = finalProps?.footerReferences;
    const firstRef = refs?.find((r) => r.type === "first");
    if (firstRef?.rId) {
      firstFooter = footers.get(firstRef.rId) ?? null;
      resolvedFirstFooterRId = firstRef.rId;
    }
  }
  if (!titlePg) {
    if (!header && firstHeader) {
      header = firstHeader;
      resolvedHeaderRId = resolvedFirstHeaderRId;
    }
    if (!footer && firstFooter) {
      footer = firstFooter;
      resolvedFooterRId = resolvedFirstFooterRId;
    }
  }
  return {
    headerContent: header,
    footerContent: footer,
    firstPageHeaderContent: firstHeader,
    firstPageFooterContent: firstFooter,
    hasTitlePg: titlePg,
    activeHeaderRId: resolvedHeaderRId,
    activeFooterRId: resolvedFooterRId,
    activeFirstHeaderRId: resolvedFirstHeaderRId,
    activeFirstFooterRId: resolvedFirstFooterRId
  };
};
function resolveEffectiveSectionProperties(documentBody, hasTitlePg) {
  const firstContentSection = documentBody?.sections?.find((section) => section.content.length > 0);
  const base = firstContentSection?.properties ?? documentBody?.finalSectionProperties;
  if (!hasTitlePg || base?.titlePg) {
    return base;
  }
  return base ? { ...base, titlePg: true } : base;
}
var pickActiveHeaderFooterRId = (resolution, position, isFirstPage) => {
  if (isFirstPage) {
    return position === "header" ? resolution.activeFirstHeaderRId : resolution.activeFirstFooterRId;
  }
  return position === "header" ? resolution.activeHeaderRId : resolution.activeFooterRId;
};
var createEmptyHeaderFooter = (document, position, isFirstPage) => {
  const pkg = document.package;
  const sectionProps = pkg.document.finalSectionProperties;
  if (!sectionProps) {
    return null;
  }
  const hdrFtrType = isFirstPage ? "first" : "default";
  const baseRId = `rId_new_${position}_${hdrFtrType}`;
  const usedRIds = new Set([
    ...pkg.headers?.keys() ?? [],
    ...pkg.footers?.keys() ?? [],
    ...pkg.relationships?.keys() ?? []
  ]);
  let rId = baseRId;
  let rIdSuffix = 2;
  while (usedRIds.has(rId)) {
    rId = `${baseRId}_${rIdSuffix}`;
    rIdSuffix++;
  }
  const emptyHf = {
    type: position,
    hdrFtrType,
    content: [{ type: "paragraph", content: [] }]
  };
  const mapKey = position === "header" ? "headers" : "footers";
  const newMap = new Map(pkg[mapKey]);
  newMap.set(rId, emptyHf);
  const refKey = position === "header" ? "headerReferences" : "footerReferences";
  const existingRefs = sectionProps[refKey] ?? [];
  const newRef = { type: hdrFtrType, rId };
  return {
    ...document,
    package: {
      ...pkg,
      [mapKey]: newMap,
      document: {
        ...pkg.document,
        finalSectionProperties: {
          ...sectionProps,
          [refKey]: [...existingRefs, newRef]
        }
      }
    }
  };
};
var saveHeaderFooterContent = ({
  document,
  position,
  isFirstPage,
  activeRId,
  blocks
}) => {
  const pkg = document.package;
  const mapKey = position === "header" ? "headers" : "footers";
  const map = pkg[mapKey];
  const existing = map?.get(activeRId);
  if (!map || !existing) {
    return null;
  }
  const updated = {
    ...existing,
    type: position,
    hdrFtrType: isFirstPage ? "first" : "default",
    content: blocks
  };
  clearHeaderFooterVerbatimXml(updated);
  const newMap = new Map(map);
  newMap.set(activeRId, updated);
  return {
    ...document,
    package: {
      ...pkg,
      [mapKey]: newMap
    }
  };
};
var removeHeaderFooter = ({
  document,
  position,
  activeRId
}) => {
  const pkg = document.package;
  const refKey = position === "header" ? "headerReferences" : "footerReferences";
  const mapKey = position === "header" ? "headers" : "footers";
  const newMap = new Map(pkg[mapKey]);
  newMap.delete(activeRId);
  const stripRef = (sp) => {
    const refs = sp[refKey];
    if (!refs?.some((r) => r.rId === activeRId)) {
      return sp;
    }
    return {
      ...sp,
      [refKey]: refs.filter((r) => r.rId !== activeRId)
    };
  };
  const oldDoc = pkg.document;
  const newSections = oldDoc.sections?.map((s) => ({
    ...s,
    properties: stripRef(s.properties)
  }));
  const newFinalProps = oldDoc.finalSectionProperties ? stripRef(oldDoc.finalSectionProperties) : oldDoc.finalSectionProperties;
  return {
    ...document,
    package: {
      ...pkg,
      [mapKey]: newMap,
      document: {
        ...oldDoc,
        ...newSections !== undefined ? { sections: newSections } : {},
        ...newFinalProps !== undefined ? { finalSectionProperties: newFinalProps } : {}
      }
    }
  };
};
export {
  createEmptyHeaderFooter,
  pickActiveHeaderFooterRId,
  removeHeaderFooter,
  resolveEffectiveSectionProperties,
  resolveHeaderFooterContent,
  saveHeaderFooterContent
};
