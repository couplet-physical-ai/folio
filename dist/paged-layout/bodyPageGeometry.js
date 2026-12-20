// src/paged-layout/bodyPageGeometry.ts
import { bodyMarginsClearHeaderFooter } from "../layout-bridge/convert/headerFooterBodyClearance.js";
import { getColumns } from "../layout-bridge/sectionColumns.js";
import { measureBlocks } from "../layout-engine/measure/measureBlocks.js";
import { computePerBlockMeasureInputs } from "./sectionBlockWidths.js";
import {
  getMargins,
  getPageNumbering,
  getPageSize
} from "./sectionGeometry.js";
function bodyBlocksClearSectionHeaderFooter(blocks, {
  authoredMargins,
  pageHeight,
  sectionHeaderFooterRefs,
  headerContentByRId,
  footerContentByRId
}) {
  if (!sectionHeaderFooterRefs) {
    return blocks;
  }
  let sectionIndex = 0;
  let currentAuthoredMargins = authoredMargins;
  let currentPageHeight = pageHeight;
  let changed = false;
  const nextBlocks = blocks.map((block) => {
    if (block.kind !== "sectionBreak") {
      return block;
    }
    currentAuthoredMargins = block.margins ?? currentAuthoredMargins;
    currentPageHeight = block.pageSize?.h ?? currentPageHeight;
    const refs = sectionHeaderFooterRefs[sectionIndex];
    sectionIndex += 1;
    const effectiveMargins = bodyMarginsClearHeaderFooter({
      authoredMargins: currentAuthoredMargins,
      pageHeight: currentPageHeight,
      preparedHeader: refs?.headerDefault ? headerContentByRId?.get(refs.headerDefault) : undefined,
      preparedFooter: refs?.footerDefault ? footerContentByRId?.get(refs.footerDefault) : undefined
    });
    if (effectiveMargins === currentAuthoredMargins && block.margins === currentAuthoredMargins) {
      return block;
    }
    changed = true;
    return { ...block, margins: effectiveMargins };
  });
  return changed ? nextBlocks : blocks;
}
var arePageMarginsEqual = (left, right) => left.top === right.top && left.right === right.right && left.bottom === right.bottom && left.left === right.left && left.header === right.header && left.footer === right.footer;
var mirrorPageMarginsIfNeeded = (authoredMargins, pageNumber, mirrorMargins) => mirrorMargins && pageNumber % 2 === 0 ? {
  ...authoredMargins,
  left: authoredMargins.right,
  right: authoredMargins.left
} : authoredMargins;
function attachAuthoredMarginsToLayoutPages(layout, options) {
  let changed = false;
  const pages = layout.pages.map((page) => {
    const sectionProperties = options.sectionPropertiesForMargins[page.sectionIndex ?? 0];
    const authoredMargins = mirrorPageMarginsIfNeeded(sectionProperties ? getMargins(sectionProperties, options.gutterSettings) : options.authoredMargins, page.number, options.mirrorMargins);
    if (page.authoredMargins && arePageMarginsEqual(page.authoredMargins, authoredMargins)) {
      return page;
    }
    changed = true;
    return { ...page, authoredMargins };
  });
  return changed ? { ...layout, pages } : layout;
}
var resolveBodyPageGeometry = ({
  blocks: authoredBlocks,
  pageSize,
  margins,
  columns,
  pageNumbering,
  sections,
  finalSection,
  settings,
  sectionHeaderFooterRefs,
  header,
  footer,
  headerContentByRId,
  footerContentByRId
}) => {
  const headerOf = (rId) => rId ? headerContentByRId?.get(rId) : undefined;
  const footerOf = (rId) => rId ? footerContentByRId?.get(rId) : undefined;
  const clearedSectionMargins = (index, stories) => {
    const properties = sections[index];
    return bodyMarginsClearHeaderFooter({
      authoredMargins: properties ? getMargins(properties, settings) : margins,
      pageHeight: (properties ? getPageSize(properties) : pageSize).h,
      preparedHeader: headerOf(stories.header),
      preparedFooter: footerOf(stories.footer)
    });
  };
  const sectionEvenPageMargins = sectionHeaderFooterRefs?.map((refs, index) => refs.evenAndOddHeaders === true ? clearedSectionMargins(index, {
    header: refs.headerEven,
    footer: refs.footerEven
  }) : undefined);
  const sectionFirstPageMargins = sectionHeaderFooterRefs?.map((refs, index) => refs.titlePg === true ? clearedSectionMargins(index, {
    header: refs.headerFirst,
    footer: refs.footerFirst
  }) : undefined);
  const blocks = bodyBlocksClearSectionHeaderFooter(authoredBlocks, {
    authoredMargins: margins,
    pageHeight: pageSize.h,
    sectionHeaderFooterRefs,
    headerContentByRId,
    footerContentByRId
  });
  const bodyConfig = {
    pageSize,
    margins: bodyMarginsClearHeaderFooter({
      authoredMargins: margins,
      pageHeight: pageSize.h,
      preparedHeader: header,
      preparedFooter: footer
    }),
    pageNumbering,
    ...columns === undefined ? {} : { columns }
  };
  const finalRefs = sectionHeaderFooterRefs?.at(-1);
  const finalColumns = getColumns(finalSection);
  const finalConfig = finalSection === undefined ? bodyConfig : {
    pageSize: getPageSize(finalSection),
    margins: bodyMarginsClearHeaderFooter({
      authoredMargins: getMargins(finalSection, settings),
      pageHeight: getPageSize(finalSection).h,
      preparedHeader: sectionHeaderFooterRefs === undefined ? header : headerOf(finalRefs?.headerDefault),
      preparedFooter: sectionHeaderFooterRefs === undefined ? footer : footerOf(finalRefs?.footerDefault)
    }),
    pageNumbering: getPageNumbering(finalSection),
    ...finalColumns === undefined ? {} : { columns: finalColumns }
  };
  const perBlock = computePerBlockMeasureInputs({
    blocks,
    bodyConfig,
    finalConfig
  });
  const measureGeometry = {
    pageWidth: perBlock.pageWidths,
    pageHeight: perBlock.pageHeights,
    marginLeft: perBlock.marginLefts,
    marginRight: perBlock.marginRights,
    marginBottom: perBlock.marginBottoms,
    contentLeft: perBlock.contentLefts,
    physicalPage: {
      pageWidth: perBlock.physicalPageGeometry.pageWidths,
      pageHeight: perBlock.physicalPageGeometry.pageHeights,
      marginTop: perBlock.physicalPageGeometry.marginTops,
      marginLeft: perBlock.physicalPageGeometry.marginLefts,
      marginRight: perBlock.physicalPageGeometry.marginRights,
      marginBottom: perBlock.physicalPageGeometry.marginBottoms
    },
    columnIndex: perBlock.columnIndices,
    columnCount: perBlock.columnCounts,
    sectionAdvances: perBlock.sectionAdvances
  };
  return {
    blocks,
    blockWidths: perBlock.widths,
    measure: (measured, fieldValues, inputs) => measureBlocks(measured, perBlock.widths, fieldValues, perBlock.marginTops, measureGeometry, inputs),
    layoutOptions: {
      pageSize,
      margins: bodyConfig.margins,
      pageNumbering,
      ...columns === undefined ? {} : { columns },
      ...finalSection === undefined ? {} : {
        finalPageSize: finalConfig.pageSize,
        finalMargins: finalConfig.margins,
        finalColumns: finalConfig.columns ?? { count: 1, gap: 0 },
        finalPageNumbering: finalConfig.pageNumbering
      },
      ...sectionHeaderFooterRefs === undefined ? {} : { sectionHeaderFooterRefs },
      ...sectionFirstPageMargins === undefined ? {} : { sectionFirstPageMargins },
      ...sectionEvenPageMargins === undefined ? {} : { sectionEvenPageMargins }
    }
  };
};
export {
  attachAuthoredMarginsToLayoutPages,
  resolveBodyPageGeometry
};
