// src/layout-engine/footnoteContinuation.ts
import { measuredLineAdvance } from "./lineFlow.js";
import { noteSpaceBefore } from "./measure/storyParagraphSpacing.js";
import { FOOTNOTE_ENTRY_MARGIN_BOTTOM, footnoteSeparatorBandOf } from "./types.js";
var NOTE_SHARE_OF_PAGE = 0.75;
var EPSILON = 0.01;
var contentHeightOf = (page) => page.size.h - page.margins.top - page.margins.bottom;
var noteShareOf = (contentHeight) => Math.max(0, contentHeight) * NOTE_SHARE_OF_PAGE;
var footnoteReservationHeights = (heights, contentHeight) => {
  const share = noteShareOf(contentHeight);
  const reserved = new Map;
  for (const [id, height] of heights) {
    reserved.set(id, Math.min(height, share));
  }
  return reserved;
};
var blockHeight = (measure) => {
  if (measure.kind === "paragraph" || measure.kind === "table") {
    return measure.totalHeight;
  }
  return measure.kind === "image" || measure.kind === "textBox" ? measure.height : 0;
};
var keepsTwoLines = (block) => block?.kind === "paragraph" && block.attrs?.widowControl !== false;
var footnoteBlockExtents = (content) => {
  let top = 0;
  return content.measures.map((measure, index) => {
    const partBottoms = [];
    let bottom = top + noteSpaceBefore(content.blocks?.[index], measure);
    if (measure.kind === "paragraph") {
      for (const line of measure.lines) {
        bottom += measuredLineAdvance(line);
        partBottoms.push(bottom);
      }
    } else if (measure.kind === "table") {
      for (const row of measure.rows) {
        bottom += row.height;
        partBottoms.push(bottom);
      }
    }
    top += blockHeight(measure);
    return { partBottoms, bottom: top };
  });
};
var inBlockBreakOffsets = ({ partBottoms }, block) => {
  const minimum = keepsTwoLines(block) ? 2 : 1;
  return partBottoms.filter((_, index) => index + 1 >= minimum && partBottoms.length - (index + 1) >= minimum);
};
var footnoteBreakOffsets = (content) => {
  const offsets = [];
  for (const [index, extent] of footnoteBlockExtents(content).entries()) {
    offsets.push(...inBlockBreakOffsets(extent, content.blocks?.[index]));
    offsets.push(extent.bottom);
  }
  offsets.push(content.height);
  return [...new Set(offsets)].toSorted((a, b) => a - b);
};
var footnoteWindowShows = (window, bottom) => bottom > window.from + EPSILON && bottom <= window.to + EPSILON;
var footnoteHeadHeights = (contentById, heights) => {
  const heads = new Map;
  for (const [id, height] of heights) {
    const content = contentById.get(id);
    const firstCut = content ? footnoteBreakOffsets(content).at(0) : undefined;
    if (content === undefined || firstCut === undefined) {
      heads.set(id, height);
      continue;
    }
    heads.set(id, Math.min(height, firstCut + height - content.height));
  }
  return heads;
};
var bodyBottomOf = (page) => {
  let bottom = 0;
  for (const fragment of page.fragments) {
    bottom = Math.max(bottom, fragment.y + ("height" in fragment ? fragment.height : 0));
  }
  return Math.max(0, bottom - page.margins.top);
};
var placeEntries = ({
  entries,
  room,
  fullRoom,
  contentById,
  separatorHeight
}) => {
  const ids = [];
  const windows = [];
  const rest = [];
  let left = room;
  let cut = false;
  let height = separatorHeight;
  for (const { noteId, from } of entries) {
    const content = contentById.get(noteId);
    if (!content)
      continue;
    if (cut) {
      rest.push({ noteId, from });
      continue;
    }
    const remaining = content.height - from;
    if (remaining + FOOTNOTE_ENTRY_MARGIN_BOTTOM <= left + EPSILON) {
      ids.push(noteId);
      if (from > 0)
        windows.push({ noteId, from, to: content.height });
      left -= remaining + FOOTNOTE_ENTRY_MARGIN_BOTTOM;
      height += remaining + FOOTNOTE_ENTRY_MARGIN_BOTTOM;
      continue;
    }
    const start = from + EPSILON;
    const offsets = footnoteBreakOffsets(content).filter((offset) => offset > start);
    let fitting;
    for (const offset of offsets) {
      if (offset - from <= left + EPSILON)
        fitting = offset;
    }
    const next = offsets.at(0);
    const oversized = ids.length === 0 && next !== undefined && next - from > fullRoom + EPSILON;
    const to = fitting ?? (oversized ? next : undefined);
    cut = true;
    if (to === undefined) {
      rest.push({ noteId, from });
      continue;
    }
    ids.push(noteId);
    windows.push({ noteId, from, to });
    height += to - from + FOOTNOTE_ENTRY_MARGIN_BOTTOM;
    if (to < content.height - EPSILON)
      rest.push({ noteId, from: to });
  }
  return { ids, windows, rest, height: ids.length === 0 ? 0 : height };
};
var planFootnoteContinuation = ({
  pages,
  contentById,
  trailingPages = 0,
  continuationSeparator
}) => {
  const plan = {
    pages: new Map,
    carriedHeights: new Map,
    extraPages: 0,
    trailingPages
  };
  const last = pages.at(-1);
  if (!last)
    return plan;
  const continuationBandFor = (entries) => (entries[0]?.from ?? 0) > 0 ? continuationSeparator : undefined;
  const bandFor = (page, entries) => continuationBandFor(entries) ?? footnoteSeparatorBandOf(page);
  const reserveFor = (entries, fromPage) => {
    let needed = bandFor(pages[fromPage - 1] ?? last, entries).height;
    for (const { noteId, from } of entries) {
      const height = contentById.get(noteId)?.height ?? from;
      needed += height - from + FOOTNOTE_ENTRY_MARGIN_BOTTOM;
    }
    for (let next = fromPage;needed > EPSILON; next += 1) {
      const share = noteShareOf(contentHeightOf(pages[next - 1] ?? last));
      if (share <= EPSILON) {
        if (next > pages.length)
          break;
        continue;
      }
      plan.carriedHeights.set(next, Math.min(needed, share));
      needed -= share;
    }
  };
  let carried = [];
  for (const page of pages) {
    const own = (page.footnoteIds ?? []).map((noteId) => ({ noteId, from: 0 }));
    const entries = [...carried, ...own];
    const separatorHeight = bandFor(page, entries).height;
    const fullRoom = contentHeightOf(page) - separatorHeight;
    const placed = placeEntries({
      entries,
      room: fullRoom - bodyBottomOf(page),
      fullRoom,
      contentById,
      separatorHeight
    });
    if (carried.length > 0 || placed.rest.length > 0) {
      plan.pages.set(page.number, {
        ids: placed.ids,
        windows: placed.windows,
        height: placed.height,
        separator: continuationBandFor(entries)
      });
    }
    carried = placed.rest;
    if (carried.length > 0)
      reserveFor(carried, page.number + 1);
  }
  while (carried.length > 0) {
    plan.extraPages += 1;
    const separatorHeight = bandFor(last, carried).height;
    const fullRoom = contentHeightOf(last) - separatorHeight;
    carried = placeEntries({
      entries: carried,
      room: fullRoom,
      fullRoom,
      contentById,
      separatorHeight
    }).rest;
  }
  let surplus = 0;
  if (plan.extraPages === 0) {
    const noteOn = (page) => plan.pages.get(page.number)?.ids.length ?? page.footnoteIds?.length ?? 0;
    for (const page of pages.slice(pages.length - trailingPages).toReversed()) {
      if (page.fragments.length > 0 || noteOn(page) > 0)
        break;
      surplus += 1;
    }
  }
  plan.trailingPages = trailingPages + plan.extraPages - surplus;
  return plan;
};
var footnoteContinuationSettled = (used, plan) => {
  if (used.trailingPages !== plan.trailingPages)
    return false;
  if ((used.carriedHeights?.size ?? 0) !== plan.carriedHeights.size) {
    return false;
  }
  for (const [page, height] of plan.carriedHeights) {
    if (Math.abs((used.carriedHeights?.get(page) ?? -1) - height) > EPSILON) {
      return false;
    }
  }
  return true;
};
var applyFootnoteContinuation = (pages, plan) => pages.map((page) => {
  const placed = plan.pages.get(page.number);
  if (!placed)
    return page;
  const next = {
    ...page,
    footnoteIds: placed.ids,
    footnoteReservedHeight: placed.height
  };
  if (placed.windows.length > 0)
    next.footnoteWindows = placed.windows;
  if (placed.separator !== undefined) {
    next.footnoteSeparator = placed.separator;
  }
  return next;
});
var MAX_CONTINUATION_ROUNDS = 4;
var settleFootnoteContinuation = ({
  layout,
  contentById,
  continuationSeparator,
  used,
  relayout
}) => {
  let current = layout;
  let { carriedHeights, trailingPages } = used;
  const relayoutWith = (nextCarried, nextTrailing) => {
    current = relayout(nextCarried, nextTrailing);
    carriedHeights = nextCarried;
    trailingPages = nextTrailing;
  };
  const plan = () => planFootnoteContinuation({
    pages: current.pages,
    contentById,
    trailingPages,
    continuationSeparator
  });
  let continuation = plan();
  for (let round = 0;round < MAX_CONTINUATION_ROUNDS && !footnoteContinuationSettled({ carriedHeights, trailingPages }, continuation); round += 1) {
    relayoutWith(continuation.carriedHeights, continuation.trailingPages);
    continuation = plan();
  }
  while (continuation.extraPages > 0) {
    relayoutWith(carriedHeights, continuation.trailingPages);
    continuation = plan();
  }
  if (continuation.pages.size === 0) {
    return { layout: current, changed: false };
  }
  return {
    layout: {
      ...current,
      pages: applyFootnoteContinuation(current.pages, continuation)
    },
    changed: true
  };
};
export {
  applyFootnoteContinuation,
  footnoteBlockExtents,
  footnoteBreakOffsets,
  footnoteContinuationSettled,
  footnoteHeadHeights,
  footnoteReservationHeights,
  footnoteWindowShows,
  planFootnoteContinuation,
  settleFootnoteContinuation
};
