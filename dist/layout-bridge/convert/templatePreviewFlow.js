// src/layout-bridge/convert/templatePreviewFlow.ts
import {
  templatePreviewHidesWholeBlock,
  templatePreviewValueFingerprint
} from "../../prosemirror/plugins/templatePreviewValues.js";
var isHiddenWholeBlock = (block, hidden) => {
  const pmStart = "pmStart" in block ? block.pmStart : undefined;
  const pmEnd = "pmEnd" in block ? block.pmEnd : undefined;
  if (pmStart === undefined || pmEnd === undefined) {
    return false;
  }
  return hidden.some((range) => templatePreviewHidesWholeBlock(range, { pmStart, pmEnd }));
};
function applyTemplatePreviewToBlocks(blocks, { entries, hidden, mode }) {
  if (entries.length === 0 && hidden.length === 0) {
    return blocks;
  }
  const sorted = [...entries].sort((a, b) => a.from - b.from);
  let changed = false;
  const next = [];
  for (const block of blocks) {
    if (isHiddenWholeBlock(block, hidden)) {
      changed = true;
      continue;
    }
    const transformed = transformBlock(block, sorted, mode);
    changed ||= transformed !== block;
    next.push(transformed);
  }
  return changed ? next : blocks;
}
function transformBlock(block, entries, mode) {
  if (block.kind === "paragraph") {
    return transformParagraph(block, entries, mode);
  }
  if (block.kind === "table") {
    return transformTable(block, entries, mode);
  }
  if (block.kind === "textBox") {
    return transformTextBox(block, entries, mode);
  }
  return block;
}
function transformTable(block, entries, mode) {
  let changed = false;
  const rows = [];
  for (const row of block.rows) {
    let rowChanged = false;
    const cells = [];
    for (const cell of row.cells) {
      let cellChanged = false;
      const cellBlocks = [];
      for (const cellBlock of cell.blocks) {
        const transformed = transformBlock(cellBlock, entries, mode);
        cellChanged ||= transformed !== cellBlock;
        cellBlocks.push(transformed);
      }
      cells.push(cellChanged ? { ...cell, blocks: cellBlocks } : cell);
      rowChanged ||= cellChanged;
    }
    rows.push(rowChanged ? { ...row, cells } : row);
    changed ||= rowChanged;
  }
  return changed ? { ...block, rows } : block;
}
function transformTextBox(block, entries, mode) {
  let changed = false;
  const content = [];
  for (const contentBlock of block.content) {
    const transformed = contentBlock.kind === "table" ? transformTable(contentBlock, entries, mode) : transformParagraph(contentBlock, entries, mode);
    changed ||= transformed !== contentBlock;
    content.push(transformed);
  }
  return changed ? { ...block, content } : block;
}
function transformParagraph(block, entries, mode) {
  const blockFrom = block.pmStart;
  const blockTo = block.pmEnd;
  if (blockFrom !== undefined && blockTo !== undefined) {
    const touches = entries.some((entry) => entry.from < blockTo && entry.to > blockFrom);
    if (!touches) {
      return block;
    }
  }
  const runs = [];
  let changed = false;
  for (const run of block.runs) {
    if (transformRun(run, entries, mode, runs)) {
      changed = true;
    }
  }
  return changed ? { ...block, runs } : block;
}
function transformRun(run, entries, mode, out) {
  const pmStart = run.pmStart;
  const pmEnd = run.pmEnd;
  if (pmStart === undefined || pmEnd === undefined) {
    out.push(run);
    return false;
  }
  const overlapping = entries.filter((entry) => entry.from < pmEnd && entry.to > pmStart);
  if (overlapping.length === 0) {
    out.push(run);
    return false;
  }
  if (run.kind !== "text") {
    return true;
  }
  let cursor = pmStart;
  for (const entry of overlapping) {
    if (entry.from > cursor) {
      out.push(sliceTextRun(run, pmStart, cursor, entry.from));
    }
    if (entry.from >= pmStart) {
      out.push(...buildValueRuns(run, entry, mode));
    }
    cursor = Math.min(entry.to, pmEnd);
  }
  if (cursor < pmEnd) {
    out.push(sliceTextRun(run, pmStart, cursor, pmEnd));
  }
  return true;
}
function sliceTextRun(run, base, from, to) {
  return {
    ...run,
    text: run.text.slice(from - base, to - base),
    pmStart: from,
    pmEnd: to
  };
}
var VALUE_LINE_BREAK_RE = /\r\n|[\n\r]/u;
function pushValueSpan(out, valueRun, pendingCr) {
  const text = pendingCr && valueRun.text.startsWith(`
`) ? valueRun.text.slice(1) : valueRun.text;
  const segments = text.split(VALUE_LINE_BREAK_RE);
  for (const [index, segment] of segments.entries()) {
    if (index > 0) {
      out.push({
        kind: "lineBreak",
        pmStart: valueRun.pmStart,
        pmEnd: valueRun.pmEnd
      });
    }
    if (segment !== "") {
      out.push({ ...valueRun, text: segment });
    }
  }
  return text.endsWith("\r");
}
function buildValueRuns(host, entry, mode) {
  const runs = [];
  const base = {
    ...host,
    pmStart: entry.from,
    pmEnd: entry.to,
    templatePreview: mode
  };
  if (typeof entry.value === "string") {
    pushValueSpan(runs, { ...base, text: entry.value }, false);
    return runs;
  }
  let pendingCr = false;
  for (const span of entry.value.runs) {
    const valueRun = { ...base, text: span.text };
    if (span.bold === true) {
      valueRun.bold = true;
    }
    if (span.italic === true) {
      valueRun.italic = true;
    }
    pendingCr = pushValueSpan(runs, valueRun, pendingCr);
  }
  return runs;
}
var entryKey = (entry) => `${entry.from}:${entry.to}:${templatePreviewValueFingerprint(entry.value)}`;
var hiddenKey = (range) => `${range.from}:${range.to}:${range.expr}`;
var growOverUnknown = (ranges, key, known, bounds) => {
  for (const range of ranges) {
    if (known.has(key(range))) {
      continue;
    }
    bounds.from = Math.min(bounds.from, range.from);
    bounds.to = Math.max(bounds.to, range.to);
  }
};
function templatePreviewDirtyRange(previous, next) {
  const bounds = {
    from: Number.POSITIVE_INFINITY,
    to: Number.NEGATIVE_INFINITY
  };
  growOverUnknown(previous.entries, entryKey, new Set(next.entries.map(entryKey)), bounds);
  growOverUnknown(next.entries, entryKey, new Set(previous.entries.map(entryKey)), bounds);
  growOverUnknown(previous.hidden, hiddenKey, new Set(next.hidden.map(hiddenKey)), bounds);
  growOverUnknown(next.hidden, hiddenKey, new Set(previous.hidden.map(hiddenKey)), bounds);
  if (bounds.from === Number.POSITIVE_INFINITY) {
    return null;
  }
  return bounds;
}
export {
  applyTemplatePreviewToBlocks,
  templatePreviewDirtyRange
};
