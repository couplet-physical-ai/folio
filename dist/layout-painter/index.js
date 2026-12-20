// src/layout-painter/index.ts
import { panic } from "better-result";
import { releaseDisplayPageResources as releaseDisplayPageResources2 } from "../display-list/pageResourceOwnership.js";
import { releaseDisplayPageResources } from "../display-list/pageResourceOwnership.js";
import {
  layoutPageFieldContext as layoutPageFieldContext2
} from "../fields/paintedFieldText.js";
import { layoutPageFieldContext } from "../fields/paintedFieldText.js";
import { buildSectionPageCounts } from "../fields/sectionPageCounts.js";
import { scrollEditorElementIntoView } from "../paged-layout/editorScrollRoot.js";
import { IMAGE_CLASS_NAMES } from "../render-dom/imageClassNames.js";
import { createDefaultRegistry as createDefaultRegistry2 } from "./registry/modules.js";
import { createDefaultRegistry } from "./registry/modules.js";
import { createFeatureRegistry } from "./registry/registry.js";
import { FRAGMENT_CLASS_NAMES, renderFragment } from "./renderFragment.js";
import { renderImageFragment } from "./renderImage.js";
import { renderPage, renderPages } from "./renderPage.js";
import {
  renderLine,
  renderParagraphFragment,
  sliceRunsForLine
} from "./renderParagraph.js";
import {
  renderTableFragment,
  TABLE_CLASS_NAMES,
  tableDevicePixelStyle
} from "./renderTable.js";
import { renderTextBoxFragment, TEXTBOX_CLASS_NAMES } from "./renderTextBox.js";
class LayoutPainter {
  container = null;
  blockLookup = new Map;
  pageStates = [];
  totalPages = 0;
  options;
  doc;
  registry;
  constructor(options = {}) {
    this.options = options;
    this.doc = options.document ?? document;
    this.registry = options.registry ?? createDefaultRegistry();
  }
  setBlockLookup(lookup) {
    this.blockLookup = lookup;
  }
  mount(container) {
    this.container = container;
    this.applyContainerStyles();
  }
  unmount() {
    if (this.container) {
      releaseDisplayPageResources(this.container);
      this.container.innerHTML = "";
    }
    this.container = null;
    this.pageStates = [];
  }
  applyContainerStyles() {
    if (!this.container) {
      return;
    }
    const pageGap = this.options.pageGap ?? 24;
    this.container.style.display = "flex";
    this.container.style.flexDirection = "column";
    this.container.style.alignItems = "center";
    this.container.style.gap = `${pageGap}px`;
    this.container.style.padding = `${pageGap}px`;
    this.container.style.backgroundColor = this.options.containerBackground ?? "var(--doc-bg, #f8f9fa)";
    this.container.style.minHeight = "100%";
  }
  paint(layout) {
    if (!this.container) {
      panic("LayoutPainter: not mounted");
    }
    const { pages } = layout;
    this.totalPages = pages.length;
    releaseDisplayPageResources(this.container);
    this.container.innerHTML = "";
    this.pageStates = [];
    const sectionPageCounts = buildSectionPageCounts(pages);
    for (const i_item of pages) {
      const page = i_item;
      const context = {
        ...layoutPageFieldContext({
          page,
          totalPages: this.totalPages,
          sectionPageCounts,
          runningStyleReferences: undefined
        }),
        section: "body"
      };
      const pageEl = this.renderPageWithLookup(page, context);
      this.container.append(pageEl);
      this.pageStates.push({
        element: pageEl,
        pageNumber: page.number,
        fragmentCount: page.fragments.length
      });
    }
  }
  renderPageWithLookup(page, context) {
    const pageEl = this.doc.createElement("div");
    pageEl.className = "layout-page";
    pageEl.dataset["pageNumber"] = String(page.number);
    pageEl.style.position = "relative";
    pageEl.style.width = `${page.size.w}px`;
    pageEl.style.height = `${page.size.h}px`;
    pageEl.style.backgroundColor = this.options.pageBackground ?? "var(--doc-canvas, #ffffff)";
    pageEl.style.color = "var(--doc-canvas-text, #1f2937)";
    pageEl.style.overflow = "hidden";
    const contentEl = this.doc.createElement("div");
    contentEl.className = "layout-page-content";
    contentEl.style.position = "absolute";
    contentEl.style.top = `${page.margins.top}px`;
    contentEl.style.left = `${page.margins.left}px`;
    contentEl.style.right = `${page.margins.right}px`;
    contentEl.style.bottom = `${page.margins.bottom}px`;
    contentEl.style.overflow = "visible";
    for (const fragment of page.fragments) {
      const fragmentEl = this.renderFragmentWithLookup(fragment, context);
      this.applyFragmentPosition(fragmentEl, fragment);
      contentEl.append(fragmentEl);
    }
    pageEl.append(contentEl);
    return pageEl;
  }
  renderFragmentWithLookup(fragment, context) {
    const lookup = this.blockLookup.get(String(fragment.blockId));
    return this.registry.render({
      fragment,
      block: lookup?.block,
      measure: lookup?.measure,
      context,
      doc: this.doc
    });
  }
  applyFragmentPosition(element, fragment) {
    element.style.position = "absolute";
    element.style.left = `${fragment.x}px`;
    element.style.top = `${fragment.y}px`;
    element.style.width = `${fragment.width}px`;
    element.style.height = `${fragment.height}px`;
  }
  getPageCount() {
    return this.totalPages;
  }
  getPageElement(index) {
    return this.pageStates[index]?.element ?? null;
  }
  scrollToPage(pageNumber) {
    const state = this.pageStates.find((s) => s.pageNumber === pageNumber);
    if (state?.element) {
      scrollEditorElementIntoView(state.element, { block: "start" });
    }
  }
}
function createPainter(options) {
  return new LayoutPainter(options);
}
export {
  FRAGMENT_CLASS_NAMES,
  IMAGE_CLASS_NAMES,
  LayoutPainter,
  TABLE_CLASS_NAMES,
  TEXTBOX_CLASS_NAMES,
  createDefaultRegistry2 as createDefaultRegistry,
  createFeatureRegistry,
  createPainter,
  layoutPageFieldContext2 as layoutPageFieldContext,
  releaseDisplayPageResources2 as releaseDisplayPageResources,
  renderFragment,
  renderImageFragment,
  renderLine,
  renderPage,
  renderPages,
  renderParagraphFragment,
  renderTableFragment,
  renderTextBoxFragment,
  sliceRunsForLine,
  tableDevicePixelStyle
};
