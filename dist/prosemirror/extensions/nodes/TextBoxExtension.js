// src/prosemirror/extensions/nodes/TextBoxExtension.ts
import {
  IMAGE_WRAP_TYPE_VALUES,
  normalizeShapeTextAnchor
} from "../../../types/documentEnumValues.js";
import { expectTextBoxAttrs } from "../../attrs/index.js";
import { createNodeExtension } from "../create.js";
function parseTextBoxPosition(raw) {
  if (!raw) {
    return;
  }
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return;
    }
    return parsed;
  } catch {
    return;
  }
}
function parseTextBoxWrapType(raw) {
  for (const value of IMAGE_WRAP_TYPE_VALUES) {
    if (value === raw) {
      return value;
    }
  }
  return;
}
function parseTextBoxAutoFit(raw) {
  if (raw === "none" || raw === "normal" || raw === "shape") {
    return raw;
  }
  return;
}
function parseTextBoxTextWrap(raw) {
  if (raw === "none" || raw === "square") {
    return raw;
  }
  return;
}
function parseTextBoxVerticalAlign(raw) {
  return normalizeShapeTextAnchor(raw);
}
function parseTextBoxWordArt(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return;
    }
    const wordArt = {};
    const fromWordArt = Reflect.get(parsed, "fromWordArt");
    if (fromWordArt !== undefined) {
      if (typeof fromWordArt !== "boolean")
        return;
      wordArt.fromWordArt = fromWordArt;
    }
    const preset = Reflect.get(parsed, "preset");
    if (preset !== undefined) {
      if (typeof preset !== "string")
        return;
      wordArt.preset = preset;
    }
    const adjustments = Reflect.get(parsed, "adjustments");
    if (adjustments !== undefined) {
      if (!Array.isArray(adjustments))
        return;
      const validAdjustments = [];
      for (const adjustment of adjustments) {
        if (typeof adjustment !== "object" || adjustment === null)
          continue;
        const name = Reflect.get(adjustment, "name");
        const formula = Reflect.get(adjustment, "formula");
        if (typeof name === "string" && typeof formula === "string") {
          validAdjustments.push({ name, formula });
        }
      }
      if (validAdjustments.length > 0)
        wordArt.adjustments = validAdjustments;
    }
    return wordArt.fromWordArt !== undefined || wordArt.preset !== undefined || wordArt.adjustments !== undefined ? wordArt : undefined;
  } catch {
    return;
  }
}
var TextBoxExtension = createNodeExtension({
  name: "textBox",
  schemaNodeName: "textBox",
  nodeSpec: {
    group: "block",
    content: "(paragraph | table | blockSdt | blockCustomXml | preservedBlock | blockBookmarkBoundary | blockMoveRangeBoundary | blockCommentRangeBoundary)+",
    isolating: true,
    draggable: true,
    attrs: {
      width: { default: 200 },
      height: { default: null },
      _docxAuthoredEmu: { default: null },
      autoFit: { default: null },
      wordArt: { default: null },
      textWrap: { default: null },
      textBoxId: { default: null },
      textBoxName: { default: null },
      alt: { default: null },
      title: { default: null },
      fillColor: { default: null },
      gradientFill: { default: null },
      outlineWidth: { default: null },
      outlineColor: { default: null },
      outlineStyle: { default: null },
      transform: { default: null },
      docxRotation: { default: null },
      docxFlipH: { default: null },
      docxFlipV: { default: null },
      marginTop: { default: null },
      marginBottom: { default: null },
      marginLeft: { default: null },
      marginRight: { default: null },
      verticalAlign: { default: null },
      displayMode: { default: "inline" },
      cssFloat: { default: null },
      wrapType: { default: "inline" },
      wrapText: { default: null },
      distTop: { default: null },
      distBottom: { default: null },
      distLeft: { default: null },
      distRight: { default: null },
      position: { default: null },
      anchor: { default: null },
      wrapDistanceSlots: { default: null },
      wrapEffectExtentSlots: { default: null },
      wrapPolygon: { default: null },
      _docxAlternateContent: { default: null },
      _docxPlacement: { default: null },
      _docxGroupId: { default: null },
      _docxAnchorId: { default: null },
      _docxGroupChild: { default: null },
      _docxTextBodyContentState: { default: { type: "authored" } },
      _docxTrackedChange: { default: null },
      _docxInlineSdts: { default: null },
      _preservedAttributes: { default: null },
      _docxHostParagraph: { default: null }
    },
    parseDOM: [
      {
        tag: "div.docx-textbox",
        getAttrs(dom) {
          if (!(dom instanceof HTMLElement)) {
            return false;
          }
          const el = dom;
          const d = el.dataset;
          const position = parseTextBoxPosition(d["position"]);
          const wrapType = parseTextBoxWrapType(d["wrapType"]);
          const autoFit = parseTextBoxAutoFit(d["autoFit"]);
          const textWrap = parseTextBoxTextWrap(d["textWrap"]);
          const verticalAlign = parseTextBoxVerticalAlign(d["verticalAlign"]);
          return {
            _docxTextBodyContentState: { type: "authored" },
            ...d["width"] ? { width: Number(d["width"]) } : {},
            ...d["height"] ? { height: Number(d["height"]) } : {},
            ...autoFit ? { autoFit } : {},
            ...d["wordArt"] ? { wordArt: parseTextBoxWordArt(d["wordArt"]) } : {},
            ...textWrap ? { textWrap } : {},
            ...d["textboxId"] ? { textBoxId: d["textboxId"] } : {},
            ...d["fillColor"] ? { fillColor: d["fillColor"] } : {},
            ...d["outlineWidth"] ? { outlineWidth: Number(d["outlineWidth"]) } : {},
            ...d["outlineColor"] ? { outlineColor: d["outlineColor"] } : {},
            ...d["outlineStyle"] ? {
              outlineStyle: d["outlineStyle"]
            } : {},
            ...d["transform"] ? { transform: d["transform"] } : {},
            ...d["marginTop"] ? { marginTop: Number(d["marginTop"]) } : {},
            ...d["marginBottom"] ? { marginBottom: Number(d["marginBottom"]) } : {},
            ...d["marginLeft"] ? { marginLeft: Number(d["marginLeft"]) } : {},
            ...d["marginRight"] ? { marginRight: Number(d["marginRight"]) } : {},
            ...verticalAlign ? { verticalAlign } : {},
            ...d["displayMode"] ? {
              displayMode: d["displayMode"]
            } : {},
            ...d["cssFloat"] ? {
              cssFloat: d["cssFloat"]
            } : {},
            ...wrapType ? { wrapType } : {},
            ...d["wrapText"] ? {
              wrapText: d["wrapText"]
            } : {},
            ...d["distTop"] ? { distTop: Number(d["distTop"]) } : {},
            ...d["distBottom"] ? { distBottom: Number(d["distBottom"]) } : {},
            ...d["distLeft"] ? { distLeft: Number(d["distLeft"]) } : {},
            ...d["distRight"] ? { distRight: Number(d["distRight"]) } : {},
            ...position ? { position } : {}
          };
        }
      }
    ],
    toDOM(node) {
      const attrs = expectTextBoxAttrs(node);
      const domAttrs = {
        class: "docx-textbox"
      };
      if (attrs.wordArt) {
        domAttrs["data-word-art"] = JSON.stringify(attrs.wordArt);
      }
      if (attrs.width) {
        domAttrs["data-width"] = String(attrs.width);
      }
      if (attrs.height) {
        domAttrs["data-height"] = String(attrs.height);
      }
      if (attrs.autoFit) {
        domAttrs["data-auto-fit"] = attrs.autoFit;
      }
      if (attrs.textWrap) {
        domAttrs["data-text-wrap"] = attrs.textWrap;
      }
      if (attrs.textBoxId) {
        domAttrs["data-textbox-id"] = attrs.textBoxId;
      }
      if (attrs.fillColor) {
        domAttrs["data-fill-color"] = attrs.fillColor;
      }
      if (attrs.outlineWidth) {
        domAttrs["data-outline-width"] = String(attrs.outlineWidth);
      }
      if (attrs.outlineColor) {
        domAttrs["data-outline-color"] = attrs.outlineColor;
      }
      if (attrs.outlineStyle) {
        domAttrs["data-outline-style"] = attrs.outlineStyle;
      }
      if (attrs.transform) {
        domAttrs["data-transform"] = attrs.transform;
      }
      if (typeof attrs.marginTop === "number") {
        domAttrs["data-margin-top"] = String(attrs.marginTop);
      }
      if (typeof attrs.marginBottom === "number") {
        domAttrs["data-margin-bottom"] = String(attrs.marginBottom);
      }
      if (typeof attrs.marginLeft === "number") {
        domAttrs["data-margin-left"] = String(attrs.marginLeft);
      }
      if (typeof attrs.marginRight === "number") {
        domAttrs["data-margin-right"] = String(attrs.marginRight);
      }
      if (attrs.verticalAlign) {
        domAttrs["data-vertical-align"] = attrs.verticalAlign;
      }
      if (attrs.displayMode) {
        domAttrs["data-display-mode"] = attrs.displayMode;
      }
      if (attrs.cssFloat) {
        domAttrs["data-css-float"] = attrs.cssFloat;
      }
      if (attrs.wrapType) {
        domAttrs["data-wrap-type"] = attrs.wrapType;
      }
      if (attrs.wrapText) {
        domAttrs["data-wrap-text"] = attrs.wrapText;
      }
      if (typeof attrs.distTop === "number") {
        domAttrs["data-dist-top"] = String(attrs.distTop);
      }
      if (typeof attrs.distBottom === "number") {
        domAttrs["data-dist-bottom"] = String(attrs.distBottom);
      }
      if (typeof attrs.distLeft === "number") {
        domAttrs["data-dist-left"] = String(attrs.distLeft);
      }
      if (typeof attrs.distRight === "number") {
        domAttrs["data-dist-right"] = String(attrs.distRight);
      }
      if (attrs.position) {
        domAttrs["data-position"] = JSON.stringify(attrs.position);
      }
      const styles = [];
      if (attrs.width) {
        styles.push(`width: ${attrs.width}px`);
      }
      if (attrs.height) {
        styles.push(`min-height: ${attrs.height}px`);
      }
      if (attrs.fillColor) {
        styles.push(`background-color: ${attrs.fillColor}`);
      }
      if (attrs.outlineWidth && attrs.outlineWidth > 0) {
        const style = attrs.outlineStyle || "solid";
        const color = attrs.outlineColor || "#000000";
        styles.push(`border: ${attrs.outlineWidth}px ${style} ${color}`);
      } else if (attrs.outlineStyle !== "none") {
        styles.push("border: 1px solid var(--doc-border, #d1d5db)");
      }
      const mt = attrs.marginTop ?? 4;
      const mb = attrs.marginBottom ?? 4;
      const ml = attrs.marginLeft ?? 7;
      const mr = attrs.marginRight ?? 7;
      styles.push(`padding: ${mt}px ${mr}px ${mb}px ${ml}px`);
      if (attrs.verticalAlign === "middle" || attrs.verticalAlign === "center") {
        styles.push("display: flex");
        styles.push("flex-direction: column");
        styles.push("justify-content: center");
      } else if (attrs.verticalAlign === "bottom") {
        styles.push("display: flex");
        styles.push("flex-direction: column");
        styles.push("justify-content: flex-end");
      }
      if (attrs.displayMode === "float" && attrs.cssFloat && attrs.cssFloat !== "none") {
        styles.push(`float: ${attrs.cssFloat}`);
        styles.push("margin: 4px 8px");
      } else if (attrs.displayMode === "block") {
        styles.push("margin-left: auto");
        styles.push("margin-right: auto");
      }
      styles.push("box-sizing: border-box");
      styles.push("overflow: hidden");
      styles.push("position: relative");
      if (attrs.transform) {
        styles.push(`transform: ${attrs.transform}`);
        styles.push("transform-origin: center center");
      }
      domAttrs["style"] = styles.join("; ");
      return ["div", domAttrs, 0];
    }
  }
});
export {
  TextBoxExtension,
  parseTextBoxWordArt
};
