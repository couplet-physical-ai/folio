// src/display-list/build/furniture.ts
import {
  applySectionHeaderFooterOptions,
  selectSectionHeaderFooterRIds
} from "../../layout-painter/renderPage.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import {
  paintHeaderFooterLayer
} from "./headerFooterPrimitives.js";
import { paintPageBorders } from "./pageBorderPrimitives.js";
import { paintFootnoteArea } from "./pageFurniture.js";
import { paintWatermark } from "./watermarkPrimitives.js";
var suppliesHeaderFooter = (furniture) => furniture.headerContent !== undefined || furniture.footerContent !== undefined || furniture.headerContentByRId !== undefined || furniture.footerContentByRId !== undefined || furniture.firstPageHeaderContent !== undefined || furniture.firstPageFooterContent !== undefined;
var suppliesWatermark = (furniture) => furniture.watermark !== undefined || furniture.watermarkByHeaderRId !== undefined;
var selectForPage = (page, furniture) => {
  const source = {
    ...furniture.headerContent === undefined ? {} : { headerContent: furniture.headerContent },
    ...furniture.footerContent === undefined ? {} : { footerContent: furniture.footerContent },
    ...furniture.headerContentByRId === undefined ? {} : { headerContentByRId: furniture.headerContentByRId },
    ...furniture.footerContentByRId === undefined ? {} : { footerContentByRId: furniture.footerContentByRId },
    ...furniture.watermark === undefined ? {} : { watermark: furniture.watermark },
    ...furniture.watermarkByHeaderRId === undefined ? {} : { watermarkByHeaderRId: furniture.watermarkByHeaderRId }
  };
  const selected = { ...source };
  if (applySectionHeaderFooterOptions(page, selected, source)) {
    return selected;
  }
  if (furniture.titlePg !== true || page.number !== 1) {
    return selected;
  }
  if (furniture.firstPageHeaderContent === undefined) {
    delete selected.headerContent;
  } else {
    selected.headerContent = furniture.firstPageHeaderContent;
  }
  if (furniture.firstPageFooterContent === undefined) {
    delete selected.footerContent;
  } else {
    selected.footerContent = furniture.firstPageFooterContent;
  }
  return selected;
};
var reportMissingStories = (page, furniture, selected, context) => {
  const refs = page.headerFooterRefs;
  if (refs === undefined) {
    return;
  }
  if (!suppliesHeaderFooter(furniture)) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.headerFooterContent,
      pageIndex: context.pageIndex,
      detail: "the page names header and footer parts, but no story content was supplied to the builder"
    });
    return;
  }
  const { headerRId, footerRId } = selectSectionHeaderFooterRIds(page);
  const isEmpty = (rId) => furniture.emptyHeaderFooterRIds?.has(rId) === true;
  const namesHeader = headerRId !== undefined && !isEmpty(headerRId);
  const namesFooter = footerRId !== undefined && !isEmpty(footerRId);
  const headerCarriedAWatermark = headerRId !== undefined && furniture.watermarkByHeaderRId?.has(headerRId) === true;
  if (namesHeader && !headerCarriedAWatermark && selected.headerContent === undefined) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.headerFooterContent,
      pageIndex: context.pageIndex,
      detail: "the header part this page selects was not among the supplied stories"
    });
  }
  if (namesFooter && selected.footerContent === undefined) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.headerFooterContent,
      pageIndex: context.pageIndex,
      detail: "the footer part this page selects was not among the supplied stories"
    });
  }
};
var paintPageFurniture = ({
  page,
  furniture,
  context
}) => {
  const selected = selectForPage(page, furniture);
  reportMissingStories(page, furniture, selected, context);
  const borders = furniture.pageBorders === undefined ? [] : paintPageBorders({
    page,
    borders: furniture.pageBorders,
    ...furniture.theme === undefined ? {} : { theme: furniture.theme },
    context
  });
  const paintsBorderBehind = furniture.pageBorders?.zOrder === "back";
  const watermark = !suppliesWatermark(furniture) || selected.watermark === undefined ? [] : paintWatermark({
    page,
    watermark: selected.watermark,
    ...furniture.embeddedFontFamilyMap ? { embeddedFontFamilyMap: furniture.embeddedFontFamilyMap } : {},
    ...furniture.documentFontFacts ? { documentFontFacts: furniture.documentFontFacts } : {},
    ...furniture.watermarkImageSrc === undefined ? {} : { imageSrc: furniture.watermarkImageSrc },
    context
  });
  const stories = [];
  if (selected.headerContent !== undefined) {
    stories.push({
      section: "header",
      content: selected.headerContent,
      ...furniture.headerDistancePx === undefined ? {} : { distancePx: furniture.headerDistancePx }
    });
  }
  if (selected.footerContent !== undefined) {
    stories.push({
      section: "footer",
      content: selected.footerContent,
      ...furniture.footerDistancePx === undefined ? {} : { distancePx: furniture.footerDistancePx }
    });
  }
  return {
    layers: {
      backBorder: (composer) => {
        if (paintsBorderBehind) {
          composer.push(borders);
        }
      },
      watermark: (composer) => {
        composer.push(watermark);
      },
      headerFooter: (composer) => {
        paintHeaderFooterLayer({ composer, page, stories, context });
      },
      frontBorder: (composer) => {
        if (!paintsBorderBehind) {
          composer.push(borders);
        }
      }
    },
    footnoteBand: (composer) => {
      paintFootnoteArea({
        composer,
        page,
        context,
        ...furniture.footnoteContentById === undefined ? {} : { contentById: furniture.footnoteContentById }
      });
    }
  };
};
export {
  paintPageFurniture,
  selectForPage
};
