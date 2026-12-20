// src/prosemirror/plugins/templatePreviewValues.ts
import { Plugin } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import { isFieldPath } from "@stll/template-conditions";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
import { scanDirectives } from "./templateDirectives.js";
var templatePreviewValueText = (value) => typeof value === "string" ? value : value.runs.map((run) => run.text).join("");
var templatePreviewValueFingerprint = (value) => {
  if (typeof value === "string") {
    return value;
  }
  return value.runs.map((run) => `${run.bold === true ? "b" : ""}${run.italic === true ? "i" : ""}:${run.text}`).join("\x00");
};
var templatePreviewHidesWholeBlock = (range, block) => range.from <= block.pmStart + 1 && range.to >= block.pmEnd - 1;
var ORIGINAL_CLASS = "folio-template-preview-original";
var HIDDEN_CLASS = "folio-template-preview-hidden";
var templatePreviewValuesKey = createPluginKeyOwner("templatePreviewValues");
function buildSpanNode(span) {
  let node = document.createTextNode(span.text);
  if (span.italic === true) {
    const em = document.createElement("em");
    em.append(node);
    node = em;
  }
  if (span.bold === true) {
    const strong = document.createElement("strong");
    strong.append(node);
    node = strong;
  }
  return node;
}
function buildValueWidget(value, mode) {
  return () => {
    const span = document.createElement("span");
    span.className = mode === "highlighted" ? "folio-template-preview-value folio-template-preview-value--highlighted" : "folio-template-preview-value";
    span.contentEditable = "false";
    if (typeof value === "string") {
      span.textContent = value;
      return span;
    }
    for (const run of value.runs) {
      span.append(buildSpanNode(run));
    }
    return span;
  };
}
var FIELD_PATH_HEAD_RE = /^[\p{L}_]/u;
var filterChainPath = ({
  conditionPath
}) => conditionPath !== undefined && isFieldPath(conditionPath) && FIELD_PATH_HEAD_RE.test(conditionPath) ? conditionPath : undefined;
var isPreviewSpan = (span) => typeof span === "object" && span !== null && typeof Reflect.get(span, "text") === "string";
var ownPreviewValue = (values, key) => {
  if (!Object.hasOwn(values, key)) {
    return;
  }
  const value = values[key];
  if (typeof value === "string") {
    return value;
  }
  if (typeof value !== "object" || value === null) {
    return;
  }
  const runs = Reflect.get(value, "runs");
  return Array.isArray(runs) && runs.every(isPreviewSpan) ? { runs } : undefined;
};
var ownVerdict = (conditions, key) => {
  if (!Object.hasOwn(conditions, key)) {
    return;
  }
  const value = conditions[key];
  return typeof value === "boolean" ? value : undefined;
};
var conditionVerdict = (conditions, opener) => {
  const exact = ownVerdict(conditions, opener.expr);
  if (exact !== undefined) {
    return exact;
  }
  const path = filterChainPath(opener);
  return path === undefined ? undefined : ownVerdict(conditions, path);
};
function collectHiddenRanges(ranges, conditions, mode) {
  if (conditions === undefined) {
    return [];
  }
  const open = [];
  const paired = [];
  for (const range of [...ranges].sort((a, b) => a.from - b.from)) {
    if (range.kind === "if" || range.kind === "for") {
      open.push({ opener: range, branches: [] });
      continue;
    }
    if (range.kind === "elif" || range.kind === "else") {
      const innermost = open.at(-1);
      if (innermost?.opener.kind === "if") {
        innermost.branches.push(range);
      }
      continue;
    }
    if (range.kind !== "endif" && range.kind !== "endfor") {
      continue;
    }
    const wanted = range.kind === "endif" ? "if" : "for";
    let block;
    for (let index = open.length - 1;index >= 0; index -= 1) {
      const candidate = open[index];
      if (candidate?.opener.kind === wanted) {
        block = candidate;
        open.length = index;
        break;
      }
    }
    if (block === undefined || block.opener.kind !== "if") {
      continue;
    }
    const { opener, branches } = block;
    const verdict = conditionVerdict(conditions, opener);
    if (verdict === undefined) {
      continue;
    }
    if (!verdict) {
      paired.push({ from: opener.from, to: range.to, expr: opener.expr });
      continue;
    }
    if (mode !== "plain") {
      continue;
    }
    paired.push({ from: opener.from, to: opener.to, expr: opener.expr });
    for (const branch of branches) {
      paired.push({ from: branch.from, to: branch.to, expr: opener.expr });
    }
    paired.push({ from: range.from, to: range.to, expr: opener.expr });
  }
  paired.sort((a, b) => a.from - b.from || b.to - a.to);
  const outermost = [];
  for (const range of paired) {
    const previous = outermost.at(-1);
    if (previous && range.to <= previous.to) {
      continue;
    }
    outermost.push(range);
  }
  return outermost;
}
function collectPreviewEntries(ranges, values, hidden) {
  const entries = [];
  for (const range of ranges) {
    if (range.kind !== "placeholder" && range.kind !== "clause") {
      continue;
    }
    const value = ownPreviewValue(values, range.expr);
    if (value === undefined || templatePreviewValueText(value) === "") {
      continue;
    }
    if (hidden.some((block) => range.from >= block.from && range.from < block.to)) {
      continue;
    }
    entries.push({ from: range.from, to: range.to, expr: range.expr, value });
  }
  return entries;
}
function projectPreview(doc, preview) {
  if (!preview) {
    return { entries: [], hidden: [] };
  }
  const hasValues = Object.keys(preview.values).length > 0;
  const hasConditions = preview.conditions !== undefined && Object.keys(preview.conditions).length > 0;
  if (!hasValues && !hasConditions) {
    return { entries: [], hidden: [] };
  }
  const ranges = scanDirectives(doc);
  const hidden = collectHiddenRanges(ranges, preview.conditions, preview.mode);
  return {
    entries: hasValues ? collectPreviewEntries(ranges, preview.values, hidden) : [],
    hidden
  };
}
function pushHiddenDecorations(doc, range, out) {
  const { from, to } = range;
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isBlock) {
      return false;
    }
    const nodeEnd = pos + node.nodeSize;
    if (templatePreviewHidesWholeBlock(range, { pmStart: pos, pmEnd: nodeEnd })) {
      out.push(Decoration.node(pos, nodeEnd, { class: HIDDEN_CLASS }));
      return false;
    }
    const contentFrom = pos + 1;
    const contentTo = nodeEnd - 1;
    if (!node.isTextblock) {
      return true;
    }
    const spanFrom = Math.max(from, contentFrom);
    const spanTo = Math.min(to, contentTo);
    if (spanTo > spanFrom) {
      out.push(Decoration.inline(spanFrom, spanTo, { class: HIDDEN_CLASS }, { inclusiveStart: false, inclusiveEnd: false }));
    }
    return false;
  });
}
function buildDecorationSet(doc, { entries, hidden }, mode) {
  if (entries.length === 0 && hidden.length === 0) {
    return DecorationSet.empty;
  }
  const decorations = [];
  for (const range of hidden) {
    pushHiddenDecorations(doc, range, decorations);
  }
  for (const entry of entries) {
    decorations.push(Decoration.inline(entry.from, entry.to, { class: ORIGINAL_CLASS }, { inclusiveStart: false, inclusiveEnd: false }), Decoration.widget(entry.from, buildValueWidget(entry.value, mode), {
      side: 1,
      marks: [],
      ignoreSelection: true,
      key: `folio-template-preview-${entry.expr}-${entry.from}-${mode}-${templatePreviewValueFingerprint(entry.value)}`
    }));
  }
  return DecorationSet.create(doc, decorations);
}
function createTemplatePreviewValuesPlugin() {
  return new Plugin({
    key: templatePreviewValuesKey.createKey(),
    state: {
      init() {
        return {
          preview: null,
          entries: [],
          hidden: [],
          decorationSet: DecorationSet.empty
        };
      },
      apply(tr, prev, _oldState, newState) {
        const meta = tr.getMeta(templatePreviewValuesKey);
        if (meta !== undefined) {
          const projection = projectPreview(newState.doc, meta.preview);
          return {
            preview: meta.preview,
            entries: projection.entries,
            hidden: projection.hidden,
            decorationSet: buildDecorationSet(newState.doc, projection, meta.preview?.mode ?? "plain")
          };
        }
        if (tr.docChanged && prev.preview) {
          const projection = projectPreview(newState.doc, prev.preview);
          return {
            preview: prev.preview,
            entries: projection.entries,
            hidden: projection.hidden,
            decorationSet: buildDecorationSet(newState.doc, projection, prev.preview.mode)
          };
        }
        return prev;
      }
    },
    props: {
      decorations(state) {
        return templatePreviewValuesKey.getState(state)?.decorationSet;
      }
    }
  });
}
var setTemplatePreviewValues = (view, preview) => {
  view.dispatch(view.state.tr.setMeta(templatePreviewValuesKey, { preview }));
};
export {
  createTemplatePreviewValuesPlugin,
  setTemplatePreviewValues,
  templatePreviewHidesWholeBlock,
  templatePreviewValueFingerprint,
  templatePreviewValueText,
  templatePreviewValuesKey
};
