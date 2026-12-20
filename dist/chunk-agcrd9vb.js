import {
  __MEMO_CACHE_SENTINEL
} from "./chunk-39rhr2fe.js";

// src/paged-editor/TemplateDirectivesOverlay.tsx
import { useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import { c as _c } from "react/compiler-runtime";
const overlayStyles = {
  position: "absolute",
  top: 0,
  left: "50%",
  width: "100vw",
  height: "100%",
  transform: "translateX(-50%)",
  pointerEvents: "none",
  zIndex: 10
};
const BLOCK_OPENERS = new Set(["if", "for"]);
const BLOCK_CLOSERS = new Set(["endif", "endfor"]);
const RAIL_WIDTH = 2.5;
const RAIL_DEPTH_GAP = 5;
const RAIL_TEXT_CLEARANCE = 6;
const RAIL_EDGE_PAD = 2;
const RAIL_SEGMENT_MIN_HEIGHT = 2;
const bandKindOf = (kind) => kind === "for" ? "for" : "if";
const railBudgetDepth = (marginWidth) => {
  const usable = marginWidth - RAIL_TEXT_CLEARANCE - RAIL_WIDTH - RAIL_EDGE_PAD;
  if (usable <= 0) {
    return 0;
  }
  return Math.floor(usable / RAIL_DEPTH_GAP);
};
const railXForDepth = (depth, contentLeft, marginWidth) => {
  const budget = railBudgetDepth(marginWidth);
  const capped = Math.min(Math.max(0, depth), budget);
  const deepestX = contentLeft - RAIL_TEXT_CLEARANCE - RAIL_WIDTH;
  return deepestX - (budget - capped) * RAIL_DEPTH_GAP;
};
const segmentBandByPages = (band, pageBands) => {
  if (pageBands.length === 0) {
    return band.bottom - band.top >= RAIL_SEGMENT_MIN_HEIGHT ? [band] : [];
  }
  const segments = [];
  for (const page of pageBands) {
    const top = Math.max(band.top, page.top);
    const bottom = Math.min(band.bottom, page.bottom);
    if (bottom - top >= RAIL_SEGMENT_MIN_HEIGHT) {
      segments.push({ top, bottom });
    }
  }
  return segments;
};
const pairBlockRanges = (ranges) => {
  const blocks = ranges.filter((r) => r.block && (BLOCK_OPENERS.has(r.kind) || BLOCK_CLOSERS.has(r.kind))).slice().sort((a, b) => a.from - b.from);
  const pairings = [];
  const stack = [];
  for (const range of blocks) {
    if (BLOCK_OPENERS.has(range.kind)) {
      stack.push({ range, depth: stack.length });
      continue;
    }
    const wantOpener = range.kind === "endif" ? "if" : "for";
    let matched;
    let matchIdx = -1;
    for (let i = stack.length - 1;i >= 0; i -= 1) {
      const entry = stack[i];
      if (entry?.range.kind === wantOpener) {
        matched = entry;
        matchIdx = i;
        break;
      }
    }
    if (!matched) {
      continue;
    }
    stack.length = matchIdx;
    pairings.push({
      blockId: matched.range.from,
      kind: bandKindOf(matched.range.kind),
      depth: matched.depth,
      openerFrom: matched.range.from,
      closerFrom: range.from,
      closerTo: range.to,
      openerExpr: matched.range.expr
    });
  }
  return pairings;
};
const closerHintLabel = (kind, openerExpr) => {
  const head = kind === "for" ? "endfor" : "endif";
  return openerExpr ? `${head} · ${openerExpr}` : head;
};
const innermostBlockAt = (pairings, caretPos) => {
  if (caretPos === null) {
    return null;
  }
  let bestBlockId = null;
  let bestOpener = Number.NEGATIVE_INFINITY;
  for (const pairing of pairings) {
    const contains = caretPos >= pairing.openerFrom && caretPos <= pairing.closerTo;
    if (contains && pairing.openerFrom > bestOpener) {
      bestOpener = pairing.openerFrom;
      bestBlockId = pairing.blockId;
    }
  }
  return bestBlockId;
};
const computeRailBands = (pairings, groups, gutter) => {
  const groupByFrom = new Map(groups.map((group) => [group.range.from, group]));
  const bands = [];
  for (const pairing of pairings) {
    const openerRect = groupByFrom.get(pairing.openerFrom)?.rects[0];
    const closerRect = groupByFrom.get(pairing.closerFrom)?.rects[0];
    if (!openerRect || !closerRect) {
      continue;
    }
    const segments = segmentBandByPages({ top: openerRect.y, bottom: closerRect.y + closerRect.height }, gutter.pageBands);
    if (segments.length === 0) {
      continue;
    }
    bands.push({
      blockId: pairing.blockId,
      kind: pairing.kind,
      railX: railXForDepth(pairing.depth, gutter.contentLeft, gutter.marginWidth),
      segments
    });
  }
  return bands;
};
const blockIdFromTarget = (target) => {
  if (!(target instanceof HTMLElement)) {
    return null;
  }
  const raw = target.dataset["folioBlockId"];
  return raw === undefined ? null : Number(raw);
};
const TemplateDirectivesOverlay = (t0) => {
  let $ = _c(10);
  let { groups, gutter, caretPos, ranges } = t0;
  let [hoveredBlockId, setHoveredBlockId] = useState(null);
  if (groups.length === 0) {
    return null;
  }
  let t1;
  if ($[0] !== caretPos || $[1] !== groups || $[2] !== gutter || $[3] !== hoveredBlockId || $[4] !== ranges) {
    let pairings = pairBlockRanges(ranges);
    let railBands = gutter ? computeRailBands(pairings, groups, gutter) : [];
    let blockIdByFrom = new Map;
    let closerLabelByFrom = new Map;
    for (const pairing of pairings) {
      blockIdByFrom.set(pairing.openerFrom, pairing.blockId);
      blockIdByFrom.set(pairing.closerFrom, pairing.blockId);
      closerLabelByFrom.set(pairing.closerFrom, closerHintLabel(pairing.kind, pairing.openerExpr));
    }
    let caretBlockId = innermostBlockAt(pairings, caretPos);
    let isActive = (blockId) => blockId === hoveredBlockId || blockId === caretBlockId;
    let t2;
    if ($[6] === __MEMO_CACHE_SENTINEL)
      t2 = (event) => {
        let blockId_0 = blockIdFromTarget(event.target);
        if (blockId_0 !== null)
          setHoveredBlockId(blockId_0);
      }, $[6] = t2;
    else
      t2 = $[6];
    let handlePointerOver = t2;
    let t3;
    if ($[7] === __MEMO_CACHE_SENTINEL)
      t3 = (event_0) => {
        let from = blockIdFromTarget(event_0.target);
        if (from === null) {
          return;
        }
        let to = blockIdFromTarget(event_0.relatedTarget);
        if (to === from) {
          return;
        }
        setHoveredBlockId((current) => current === from ? to : current);
      }, $[7] = t3;
    else
      t3 = $[7];
    let handlePointerOut = t3;
    let t4;
    if ($[8] !== isActive)
      t4 = (band) => band.segments.map((segment, segmentIdx) => /* @__PURE__ */ jsx("div", {
        className: `folio-template-band-rail folio-template-band-rail--${band.kind}${isActive(band.blockId) ? " folio-template-band-rail--active" : ""}`,
        "data-folio-block-id": band.blockId,
        style: {
          left: band.railX,
          top: segment.top,
          width: RAIL_WIDTH,
          height: Math.max(0, segment.bottom - segment.top)
        }
      }, `rail:${band.blockId}:${segmentIdx}`)), $[8] = isActive, $[9] = t4;
    else
      t4 = $[9];
    t1 = /* @__PURE__ */ jsxs("div", {
      style: overlayStyles,
      "data-folio-template-directives-overlay": "",
      onPointerOver: handlePointerOver,
      onPointerOut: handlePointerOut,
      children: [
        railBands.flatMap(t4),
        groups.flatMap((t5, groupIdx) => {
          let { range, rects } = t5;
          let blockId_1 = range.block ? blockIdByFrom.get(range.from) : undefined;
          let isBlockChip = range.block && (BLOCK_OPENERS.has(range.kind) || BLOCK_CLOSERS.has(range.kind));
          let closerLabel = range.block ? closerLabelByFrom.get(range.from) : undefined;
          let active = blockId_1 !== undefined && isActive(blockId_1);
          return rects.map((rect, idx) => /* @__PURE__ */ jsx("span", {
            className: `folio-template-directive folio-template-directive--${range.kind}${isBlockChip ? " folio-template-directive--block" : ""}${active ? " folio-template-directive--active" : ""}`,
            ...blockId_1 !== undefined ? {
              "data-folio-block-id": blockId_1
            } : {},
            ...closerLabel !== undefined ? {
              title: closerLabel
            } : {},
            style: {
              left: rect.x - 1,
              top: rect.y + 1,
              width: rect.width + 2,
              height: Math.max(0, rect.height - 2)
            }
          }, `d:${groupIdx}:${idx}`));
        })
      ]
    });
    $[0] = caretPos, $[1] = groups, $[2] = gutter, $[3] = hoveredBlockId, $[4] = ranges, $[5] = t1;
  } else
    t1 = $[5];
  return t1;
};
export {
  TemplateDirectivesOverlay
};
