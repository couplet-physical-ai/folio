// src/prosemirror/extensions/marks/HyperlinkExtension.ts
import { panic } from "better-result";
import { CellSelection } from "prosemirror-tables";
import { BUILT_IN_STYLE_NAME } from "../../../docx/builtInStyles.js";
import {
  anchorTargetAttrs,
  normalizeUserUrl,
  sanitizeExternalUrl
} from "../../../utils/urlSecurity.js";
import { expectHyperlinkMarkAttrs } from "../../attrs/index.js";
import { withCanonicalCommand } from "../../canonicalCommands.js";
import { canonicalSelectionRange } from "../../canonicalSelectionRange.js";
import {
  removeHyperlinkInRange,
  widenHyperlinkRemovalRange
} from "../../hyperlinkRemoval.js";
import { getDocumentBuiltInStyles } from "../../plugins/documentStyles.js";
import { createMarkExtension } from "../create.js";
import { isMarkActive } from "./markUtils.js";
var DOCX_HYPERLINK_INDEX_ATTRIBUTE = "data-docx-hyperlink-index";
var DOCX_HYPERLINK_ANCHOR_ATTRIBUTE = "data-docx-hyperlink-anchor";
function sanitizeStoredHref(rawHref) {
  if (!rawHref) {
    return "";
  }
  const trimmed = rawHref.trim();
  if (trimmed.startsWith("#")) {
    return trimmed;
  }
  return sanitizeExternalUrl(rawHref) ?? "";
}
function normalizeHyperlinkInput(rawHref) {
  const trimmed = rawHref.trim();
  if (trimmed.startsWith("#")) {
    return trimmed;
  }
  return normalizeUserUrl(trimmed);
}
function isHyperlinkActive(state) {
  const hlType = state.schema.marks["hyperlink"];
  if (!hlType) {
    return false;
  }
  return isMarkActive(state, hlType);
}
function getHyperlinkAttrs(state) {
  const hlType = state.schema.marks["hyperlink"];
  if (!hlType) {
    return null;
  }
  const { empty, $from, from, to } = state.selection;
  if (empty) {
    const marks = state.storedMarks ?? $from.marks();
    for (const mark of marks) {
      if (mark.type === hlType) {
        const { href, tooltip } = expectHyperlinkMarkAttrs(mark);
        return { href, ...tooltip !== undefined ? { tooltip } : {} };
      }
    }
    return null;
  }
  let attrs = null;
  state.doc.nodesBetween(from, to, (node) => {
    if (node.isText && attrs === null) {
      const mark = hlType.isInSet(node.marks);
      if (mark) {
        const { href, tooltip } = expectHyperlinkMarkAttrs(mark);
        attrs = { href, ...tooltip !== undefined ? { tooltip } : {} };
        return false;
      }
    }
    return true;
  });
  return attrs;
}
function getSelectedText(state) {
  const { from, to, empty } = state.selection;
  if (empty) {
    return "";
  }
  return state.doc.textBetween(from, to, "");
}
var HyperlinkExtension = createMarkExtension({
  name: "hyperlink",
  schemaMarkName: "hyperlink",
  markSpec: {
    attrs: {
      href: {},
      anchor: { default: null },
      tooltip: { default: null },
      rId: { default: null },
      target: { default: null },
      history: { default: null },
      docLocation: { default: null },
      _docxHyperlinkIndex: { default: null }
    },
    inclusive: false,
    parseDOM: [
      {
        tag: "a[href]",
        getAttrs: (dom) => {
          const index = dom.getAttribute(DOCX_HYPERLINK_INDEX_ATTRIBUTE);
          const docxHyperlinkIndex = index !== null && /^\d+$/u.test(index) && Number.isSafeInteger(Number(index)) ? Number(index) : undefined;
          return {
            href: sanitizeStoredHref(dom.getAttribute("href") ?? undefined),
            anchor: dom.getAttribute(DOCX_HYPERLINK_ANCHOR_ATTRIBUTE) ?? undefined,
            tooltip: dom.getAttribute("title") ?? undefined,
            target: dom.getAttribute("target") ?? undefined,
            ...docxHyperlinkIndex === undefined ? {} : { _docxHyperlinkIndex: docxHyperlinkIndex }
          };
        }
      }
    ],
    toDOM(mark) {
      const { href, anchor, target, tooltip, _docxHyperlinkIndex } = expectHyperlinkMarkAttrs(mark);
      const domAttrs = {
        href: sanitizeStoredHref(href),
        ...anchorTargetAttrs(target)
      };
      if (tooltip) {
        domAttrs["title"] = tooltip;
      }
      if (anchor !== undefined) {
        domAttrs[DOCX_HYPERLINK_ANCHOR_ATTRIBUTE] = anchor;
      }
      if (typeof _docxHyperlinkIndex === "number") {
        domAttrs[DOCX_HYPERLINK_INDEX_ATTRIBUTE] = String(_docxHyperlinkIndex);
      }
      return ["a", domAttrs, 0];
    }
  },
  onSchemaReady(ctx) {
    if (!ctx.schema.marks["hyperlink"]) {
      panic("Missing mark type: hyperlink");
    }
    const documentHyperlinkType = (state) => state.schema.marks["hyperlink"] ?? panic("Missing mark type: hyperlink");
    const setHyperlink = (href, tooltip) => withCanonicalCommand((state, dispatch) => {
      const hlType = documentHyperlinkType(state);
      const { from, to, empty } = state.selection;
      if (empty) {
        return false;
      }
      if (dispatch) {
        const mark = hlType.create({
          href: normalizeHyperlinkInput(href),
          tooltip: tooltip || null
        });
        let tr = state.tr.addMark(from, to, mark);
        state.doc.nodesBetween(from, to, (node, position) => {
          if (node.type.name !== "field" && node.type.name !== "structuredField")
            return true;
          tr = tr.removeMark(position, position + node.nodeSize, hlType);
          return false;
        });
        const textColorType = state.schema.marks["textColor"];
        if (textColorType) {
          tr = tr.removeMark(from, to, textColorType);
        }
        dispatch(tr.scrollIntoView());
      }
      return true;
    }, (state) => state.selection.empty || state.selection instanceof CellSelection ? [] : [
      {
        type: "setHyperlink",
        ...canonicalSelectionRange(state),
        href: normalizeHyperlinkInput(href),
        ...tooltip ? { tooltip } : {}
      }
    ]);
    const removalRange = (state) => {
      if (state.selection instanceof CellSelection)
        return;
      const { from, to } = widenHyperlinkRemovalRange({
        doc: state.doc,
        ...canonicalSelectionRange(state)
      });
      if (!state.selection.empty)
        return { from, to };
      const $from = state.doc.resolve(from);
      const linkMark = (from === to ? $from.marks() : state.doc.nodeAt(from)?.marks ?? []).find((mark) => mark.type === documentHyperlinkType(state));
      if (!linkMark)
        return;
      let contiguous;
      let selected;
      $from.parent.forEach((node, offset) => {
        if (!node.isInline || !node.marks.some((mark) => mark.eq(linkMark))) {
          contiguous = undefined;
          return;
        }
        const start = $from.start() + offset;
        const end = start + node.nodeSize;
        if (contiguous?.to === start)
          contiguous.to = end;
        else
          contiguous = { from: start, to: end };
        if (start <= from && from <= end)
          selected = contiguous;
      });
      return selected;
    };
    const removeHyperlink = withCanonicalCommand((state, dispatch) => {
      const range = removalRange(state);
      if (!range)
        return false;
      if (dispatch)
        dispatch(removeHyperlinkInRange(state, state.tr, range.from, range.to).scrollIntoView());
      return true;
    }, (state) => {
      const range = removalRange(state);
      if (!range)
        return [];
      const hyperlinkStyleId = getDocumentBuiltInStyles(state).styleIdForBuiltInName(BUILT_IN_STYLE_NAME.hyperlink);
      return [
        {
          type: "removeHyperlink",
          ...range,
          ...hyperlinkStyleId === undefined ? {} : { hyperlinkStyleId }
        }
      ];
    });
    const insertHyperlink = (text, href, tooltip) => withCanonicalCommand((state, dispatch) => {
      const hlType = documentHyperlinkType(state);
      if (dispatch) {
        const mark = hlType.create({
          href: normalizeHyperlinkInput(href),
          tooltip: tooltip || null
        });
        const textNode = state.schema.text(text, [mark]);
        dispatch(state.tr.replaceSelectionWith(textNode, false).scrollIntoView());
      }
      return true;
    }, (state) => state.selection instanceof CellSelection ? [] : [
      {
        type: "insertHyperlink",
        ...canonicalSelectionRange(state),
        text,
        href: normalizeHyperlinkInput(href),
        ...tooltip ? { tooltip } : {}
      }
    ]);
    return {
      commands: {
        setHyperlink,
        removeHyperlink: () => removeHyperlink,
        insertHyperlink
      }
    };
  }
});
export {
  HyperlinkExtension,
  getHyperlinkAttrs,
  getSelectedText,
  isHyperlinkActive
};
