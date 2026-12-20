// src/prosemirror/plugins/templateDirectives.ts
import {
  assertNever,
  isBlockDirectiveKind,
  scanMarkers
} from "@stll/template-conditions";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
import { createDocScanPlugin, getDocScanRanges } from "./createDocScanPlugin.js";
import { collectBlockChunks, joinChunks, offsetToDocPos } from "./pmTextScan.js";
var conditionBody = ({ inner, meta }) => inner.slice(meta.kind.length).trim();
var directiveExpr = (marker) => {
  const { meta } = marker;
  switch (meta.kind) {
    case "placeholder":
      return meta.expr;
    case "clause":
      return meta.name;
    case "num":
    case "ref":
      return meta.key;
    case "loop":
      return meta.property;
    case "if":
    case "elif":
      return conditionBody(marker);
    case "for":
      return meta.path;
    case "else":
    case "endif":
    case "endfor":
      return "";
    default:
      return assertNever(meta);
  }
};
var BLOCK_OPENER_KINDS = new Set(["if", "for"]);
var BLOCK_CLOSER_KINDS = new Set(["endif", "endfor"]);
var computeBlockDepths = (ranges) => {
  const depths = new Map;
  const stack = [];
  const ordered = ranges.filter((r) => r.block && (BLOCK_OPENER_KINDS.has(r.kind) || BLOCK_CLOSER_KINDS.has(r.kind))).slice().sort((a, b) => a.from - b.from);
  for (const range of ordered) {
    if (BLOCK_OPENER_KINDS.has(range.kind)) {
      depths.set(range.from, stack.length);
      stack.push(range.kind);
      continue;
    }
    const wantOpener = range.kind === "endif" ? "if" : "for";
    const matchIdx = stack.lastIndexOf(wantOpener);
    if (matchIdx !== -1) {
      stack.length = matchIdx;
    }
  }
  return depths;
};
var directiveAlias = (meta) => meta.kind === "for" ? meta.alias : undefined;
var directiveConditionPath = (meta) => (meta.kind === "if" || meta.kind === "elif") && meta.filters.length > 0 ? meta.expr : undefined;
var scanDirectives = (doc) => {
  const ranges = [];
  for (const chunks of collectBlockChunks(doc)) {
    const joined = joinChunks(chunks);
    const trimmed = joined.trim();
    const lineMarkers = scanMarkers(trimmed);
    const sole = lineMarkers.length === 1 ? lineMarkers[0] : undefined;
    if (sole && sole.raw === trimmed && isBlockDirectiveKind(sole.meta.kind)) {
      const last = chunks.at(-1);
      const alias = directiveAlias(sole.meta);
      const conditionPath = directiveConditionPath(sole.meta);
      ranges.push({
        from: chunks[0]?.start ?? 0,
        to: last ? last.end ?? last.start + last.text.length : 0,
        kind: sole.meta.kind,
        expr: directiveExpr(sole),
        block: true,
        ...alias !== undefined ? { alias } : {},
        ...conditionPath !== undefined ? { conditionPath } : {}
      });
      continue;
    }
    for (const marker of scanMarkers(joined)) {
      const clauseVersion = marker.meta.kind === "clause" ? marker.meta.version : undefined;
      const alias = directiveAlias(marker.meta);
      const conditionPath = directiveConditionPath(marker.meta);
      ranges.push({
        from: offsetToDocPos(chunks, marker.start),
        to: offsetToDocPos(chunks, marker.end, "end"),
        kind: marker.meta.kind,
        expr: directiveExpr(marker),
        block: false,
        ...clauseVersion !== undefined ? { clauseVersion } : {},
        ...alias !== undefined ? { alias } : {},
        ...conditionPath !== undefined ? { conditionPath } : {}
      });
    }
  }
  return ranges;
};
var templateDirectivesKey = createPluginKeyOwner("templateDirectives");
var createTemplateDirectivesPlugin = ({
  onRangesChange
} = {}) => createDocScanPlugin({
  key: templateDirectivesKey,
  initialConfig: undefined,
  scan: (doc) => scanDirectives(doc),
  ...onRangesChange ? { onRangesChange } : {}
});
var getTemplateDirectives = (state) => getDocScanRanges(templateDirectivesKey, state);
export {
  computeBlockDepths,
  createTemplateDirectivesPlugin,
  getTemplateDirectives,
  scanDirectives,
  templateDirectivesKey
};
