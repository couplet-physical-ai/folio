// src/prosemirror/extensions/marks/CharacterSpacingExtension.ts
import {
  getHorizontalScaleFactor,
  normalizeHorizontalScalePercent,
  parseHorizontalScalePercent,
  resolveTextScalePercent
} from "../../../utils/horizontalScale.js";
import { formatPx, twipsToPixels } from "../../../utils/units.js";
import { expectCharacterSpacingMarkAttrs } from "../../attrs/index.js";
import { createMarkExtension } from "../create.js";
function halfPointsToPixels(halfPoints) {
  return halfPoints / 2 * (96 / 72);
}
var CharacterSpacingExtension = createMarkExtension({
  name: "characterSpacing",
  schemaMarkName: "characterSpacing",
  markSpec: {
    attrs: {
      spacing: { default: null },
      position: { default: null },
      scale: { default: null },
      kerning: { default: null }
    },
    parseDOM: [
      {
        tag: "span.docx-char-spacing",
        getAttrs: (dom) => ({
          spacing: dom.dataset["spacing"] ? Number(dom.dataset["spacing"]) : null,
          position: dom.dataset["position"] ? Number(dom.dataset["position"]) : null,
          scale: parseHorizontalScalePercent(dom.dataset["scale"]),
          kerning: dom.dataset["kerning"] ? Number(dom.dataset["kerning"]) : null
        })
      }
    ],
    toDOM(mark) {
      const {
        spacing,
        position,
        scale: authoredScale,
        kerning
      } = expectCharacterSpacingMarkAttrs(mark);
      const scale = normalizeHorizontalScalePercent(authoredScale);
      const styles = [];
      const dataAttrs = {
        class: "docx-char-spacing"
      };
      if (spacing !== undefined && spacing !== 0) {
        styles.push(`letter-spacing: ${formatPx(twipsToPixels(spacing))}`);
        dataAttrs["data-spacing"] = String(spacing);
      }
      if (position !== undefined && position !== 0) {
        const px = halfPointsToPixels(position);
        styles.push(`vertical-align: ${formatPx(px)}`);
        dataAttrs["data-position"] = String(position);
      }
      if (scale !== undefined) {
        dataAttrs["data-scale"] = String(scale);
        const displayScale = resolveTextScalePercent(scale);
        if (displayScale !== 100) {
          styles.push(`transform: scaleX(${getHorizontalScaleFactor(displayScale)})`);
          styles.push("display: inline-block");
        }
      }
      if (kerning !== undefined) {
        dataAttrs["data-kerning"] = String(kerning);
      }
      if (styles.length > 0) {
        dataAttrs["style"] = styles.join("; ");
      }
      return ["span", dataAttrs, 0];
    }
  }
});
export {
  CharacterSpacingExtension
};
