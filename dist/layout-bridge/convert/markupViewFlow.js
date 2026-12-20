// src/layout-bridge/convert/markupViewFlow.ts
import { indexedPositionMap } from "../../internal/indexedPositionMap.js";
import { noteTableOrigin } from "../../layout-engine/measure/tableMeasureMemo.js";
function remapMarkupViewBlocks(blocks, { positionMap, changeBarRanges }) {
  const inverse = positionMap.invert();
  const cutSet = new Set;
  inverse.forEach((oldStart, oldEnd) => {
    cutSet.add(oldStart);
    cutSet.add(oldEnd);
  });
  const context = {
    toSource: indexedPositionMap(inverse),
    cuts: [...cutSet].sort((left, right) => left - right),
    changeBarRanges
  };
  return blocks.map((block) => remapBlock(block, context));
}
var touchesChangeBar = (block, ranges) => {
  const { pmStart, pmEnd } = block;
  if (pmStart === undefined || pmEnd === undefined) {
    return false;
  }
  return ranges.some((range) => range.from < pmEnd && range.to > pmStart);
};
var remapNodeRange = (range, toSource) => {
  if (range.pmStart === undefined || range.pmEnd === undefined) {
    return {};
  }
  const pmStart = toSource(range.pmStart, 1);
  return { pmStart, pmEnd: Math.max(pmStart, toSource(range.pmEnd, -1)) };
};
var remapSdtGroups = (groups, toSource) => groups === undefined ? {} : {
  sdtGroups: groups.map((group) => ({
    ...group,
    pmPos: toSource(group.pmPos, 1)
  }))
};
function remapBlock(block, context) {
  switch (block.kind) {
    case "paragraph":
      return remapParagraph(block, context);
    case "table":
      return remapTable(block, context);
    case "image":
    case "pageBreak":
    case "columnBreak":
      return { ...block, ...remapNodeRange(block, context.toSource) };
    case "textBox":
      return {
        ...block,
        ...remapNodeRange(block, context.toSource),
        content: block.content.map((contentBlock) => contentBlock.kind === "table" ? remapTable(contentBlock, context) : remapParagraph(contentBlock, context))
      };
    case "sectionBreak":
      return block;
    default: {
      const exhaustive = block;
      return exhaustive;
    }
  }
}
function remapTable(block, context) {
  const remapped = {
    ...block,
    ...remapNodeRange(block, context.toSource),
    ...remapSdtGroups(block.sdtGroups, context.toSource),
    rows: block.rows.map((row) => ({
      ...row,
      cells: row.cells.map((cell) => ({
        ...cell,
        blocks: cell.blocks.map((cellBlock) => remapBlock(cellBlock, context))
      }))
    }))
  };
  noteTableOrigin(remapped, block);
  return remapped;
}
function remapParagraph(block, context) {
  const runs = [];
  for (const run of block.runs) {
    pushRemappedRun(run, context, runs);
  }
  return {
    ...block,
    ...remapNodeRange(block, context.toSource),
    ...remapSdtGroups(block.sdtGroups, context.toSource),
    ...touchesChangeBar(block, context.changeBarRanges) ? { reviewIndicator: "change-bar" } : {},
    runs
  };
}
var firstCutAfter = (cuts, position) => {
  let low = 0;
  let high = cuts.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const cut = cuts.at(middle);
    if (cut !== undefined && cut <= position) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
};
var addressesPerCharacter = (run) => run.pmStart !== undefined && run.pmEnd !== undefined && run.templatePreview === undefined && run.text.length === run.pmEnd - run.pmStart;
function pushRemappedRun(run, context, out) {
  if (run.kind !== "text" || !addressesPerCharacter(run)) {
    out.push({ ...run, ...remapNodeRange(run, context.toSource) });
    return;
  }
  const { pmStart, pmEnd } = run;
  let pieceStart = pmStart;
  for (let index = firstCutAfter(context.cuts, pmStart);; index++) {
    const cut = context.cuts.at(index);
    const pieceEnd = cut === undefined || cut >= pmEnd ? pmEnd : cut;
    out.push({
      ...run,
      text: run.text.slice(pieceStart - pmStart, pieceEnd - pmStart),
      ...remapNodeRange({ pmStart: pieceStart, pmEnd: pieceEnd }, context.toSource)
    });
    if (pieceEnd === pmEnd) {
      return;
    }
    pieceStart = pieceEnd;
  }
}
export {
  remapMarkupViewBlocks
};
