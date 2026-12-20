// src/prosemirror/styles/styleResolver.ts
import {
  createBuiltInStyleIndex
} from "../../docx/builtInStyles.js";
import {
  BUILT_IN_DEFAULT_PARAGRAPH_FORMATTING,
  resolveDefaultParagraphStyle
} from "../../docx/defaultParagraphStyle.js";
import { mergeParagraphNumbering } from "../../docx/numberingReference.js";
import { mergeParagraphFormatting } from "../../utils/paragraphFormattingMerge.js";
import { cascadeStyleTextFormatting } from "./styleToggleCascade.js";
var BUILTIN_NORMAL_STYLE = {
  styleId: "Normal",
  type: "paragraph",
  name: "Normal",
  default: true,
  pPr: BUILT_IN_DEFAULT_PARAGRAPH_FORMATTING
};
var sourceDefinitions = new WeakMap;
var styleResolverSource = (resolver) => sourceDefinitions.get(resolver);

class StyleResolver {
  stylesById;
  builtInStyleIndex;
  docDefaults;
  defaultParagraphStyle;
  defaultCharacterStyle;
  defaultTableStyle;
  constructor(styleDefinitions) {
    if (styleDefinitions !== undefined)
      sourceDefinitions.set(this, styleDefinitions);
    this.stylesById = new Map;
    this.docDefaults = styleDefinitions?.docDefaults;
    if (styleDefinitions?.styles) {
      for (const style of styleDefinitions.styles) {
        if (style.styleId) {
          this.stylesById.set(style.styleId, style);
        }
      }
    }
    this.defaultParagraphStyle = this.findDefaultStyle("paragraph");
    this.defaultCharacterStyle = this.findDefaultStyle("character");
    this.defaultTableStyle = this.findDefaultStyle("table");
  }
  getStyle(styleId) {
    return this.stylesById.get(styleId);
  }
  get builtInStyles() {
    this.builtInStyleIndex ??= createBuiltInStyleIndex(this.stylesById.values(), this.docDefaults);
    return this.builtInStyleIndex;
  }
  getParagraphStyles() {
    const styles = [];
    for (const style of this.stylesById.values()) {
      if (style.type === "paragraph" && !style.hidden && !style.semiHidden) {
        styles.push(style);
      }
    }
    return styles.toSorted((a, b) => {
      const priorityA = a.uiPriority ?? 99;
      const priorityB = b.uiPriority ?? 99;
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }
      return (a.name ?? a.styleId).localeCompare(b.name ?? b.styleId);
    });
  }
  resolveParagraphStyle(styleId) {
    return this.resolveParagraphStyleCascade(styleId, undefined);
  }
  resolveParagraphStyleInTable(styleId, tableParagraphOverlay) {
    return this.resolveParagraphStyleCascade(styleId, tableParagraphOverlay);
  }
  resolveParagraphFormatting(styleId, tableParagraphOverlay) {
    const [defaults, overlay, style] = paragraphFormattingLayers({
      resolver: this,
      styleId,
      tableParagraphOverlay
    });
    let formatting = defaults;
    for (const layer of [overlay, style]) {
      formatting = mergeParagraphFormatting(formatting, layer) ?? formatting;
    }
    return formatting;
  }
  resolveParagraphStyleCascade(styleId, tableParagraphOverlay) {
    const paragraphFormatting = this.resolveParagraphFormatting(styleId, tableParagraphOverlay);
    const style = paragraphStyleFor(this, styleId);
    const runFormatting = cascadeStyleTextFormatting([
      { formatting: this.docDefaults?.rPr, type: "defaults" },
      { formatting: style?.rPr, type: "style" }
    ]).formatting;
    return {
      ...paragraphFormatting ? { paragraphFormatting } : {},
      ...runFormatting ? { runFormatting } : {}
    };
  }
  getNextStyleId(styleId) {
    if (!styleId) {
      return null;
    }
    const next = this.stylesById.get(styleId)?.next;
    if (!next || next === styleId) {
      return null;
    }
    const target = this.stylesById.get(next);
    if (!target || target.type !== "paragraph") {
      return null;
    }
    return next;
  }
  getTableStyles() {
    const styles = [];
    for (const style of this.stylesById.values()) {
      if (style.type === "table" && !style.hidden && !style.semiHidden) {
        styles.push(style);
      }
    }
    return styles.toSorted((a, b) => {
      const priorityA = a.uiPriority ?? 99;
      const priorityB = b.uiPriority ?? 99;
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }
      return (a.name ?? a.styleId).localeCompare(b.name ?? b.styleId);
    });
  }
  resolveRunStyle(styleId) {
    const style = styleId ? this.stylesById.get(styleId) : this.defaultCharacterStyle;
    const result = cascadeStyleTextFormatting([
      { formatting: this.docDefaults?.rPr, type: "defaults" },
      { formatting: style?.rPr, type: "style" }
    ]).formatting;
    return result && Object.keys(result).length > 0 ? result : undefined;
  }
  getRunStyleOwnProperties(styleId) {
    if (!styleId) {
      return;
    }
    const style = this.stylesById.get(styleId);
    if (!style?.rPr) {
      return;
    }
    return Object.keys(style.rPr).length > 0 ? style.rPr : undefined;
  }
  getDocDefaults() {
    return this.docDefaults;
  }
  getDefaultParagraphStyle() {
    return this.defaultParagraphStyle;
  }
  getDefaultCharacterStyle() {
    return this.defaultCharacterStyle;
  }
  getDefaultTableStyle() {
    return this.defaultTableStyle;
  }
  hasStyle(styleId) {
    return this.stylesById.has(styleId);
  }
  findDefaultStyle(type) {
    if (type === "paragraph") {
      return resolveDefaultParagraphStyle(this.stylesById.values()) ?? (this.docDefaults ? undefined : BUILTIN_NORMAL_STYLE);
    }
    for (const style of this.stylesById.values()) {
      if (style.type === type && style.default) {
        return style;
      }
    }
    return;
  }
}
function createStyleResolver(styleDefinitions) {
  return new StyleResolver(styleDefinitions);
}
var paragraphStyleFor = (resolver, styleId) => (styleId ? resolver.getStyle(styleId) : undefined) ?? resolver.getDefaultParagraphStyle();
var paragraphNumberingLayers = (resolver, styleId) => [
  resolver.getDocDefaults()?.pPr,
  paragraphStyleFor(resolver, styleId)?.pPr
];
var paragraphFormattingLayers = ({
  resolver,
  styleId,
  tableParagraphOverlay
}) => {
  const [defaults, style] = paragraphNumberingLayers(resolver, styleId);
  return [defaults, tableParagraphOverlay, style];
};
var resolveStyleParagraphNumbering = (resolver, styleId) => {
  let numbering;
  for (const layer of paragraphNumberingLayers(resolver, styleId)) {
    numbering = mergeParagraphNumbering(numbering, layer?.numPr);
  }
  return numbering;
};
export {
  StyleResolver,
  createStyleResolver,
  resolveStyleParagraphNumbering,
  styleResolverSource
};
