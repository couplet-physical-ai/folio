// src/layout-bridge/convert/sectionBoundaries.ts
import { parseSectionBreakType } from "../../prosemirror/sectionCarrier.js";
import { withParagraphAttrs } from "./flowBlockPostprocessing.js";
import { twipsToPixels } from "./flowConversionShared.js";
function getLastMapKey(map) {
  let lastKey;
  for (const key of map.keys()) {
    lastKey = key;
  }
  return lastKey;
}
function applySectionStartsToBoundaries(blocks, finalSectionStart, marks) {
  const breakIndexes = [];
  for (let index = 0;index < blocks.length; index += 1) {
    if (blocks[index]?.kind === "sectionBreak") {
      breakIndexes.push(index);
    }
  }
  if (breakIndexes.length === 0) {
    return [...blocks];
  }
  const result = [...blocks];
  for (let index = 0;index < breakIndexes.length; index += 1) {
    const boundaryIndex = breakIndexes[index];
    if (boundaryIndex === undefined) {
      continue;
    }
    const boundary = blocks[boundaryIndex];
    if (boundary?.kind !== "sectionBreak") {
      continue;
    }
    const nextBoundaryIndex = breakIndexes[index + 1];
    const nextBoundary = nextBoundaryIndex === undefined ? undefined : blocks[nextBoundaryIndex];
    const nextStart = nextBoundary?.kind === "sectionBreak" ? nextBoundary.type : finalSectionStart;
    const translated = { ...boundary };
    if (nextStart === undefined) {
      delete translated.type;
    } else {
      translated.type = nextStart;
    }
    result[boundaryIndex] = translated;
    if (nextStart === "continuous" || nextStart === "nextColumn")
      continue;
    const after = marks.get(boundary.id)?.after ?? 0;
    const opening = blocks[boundaryIndex + 1];
    if (after <= 0 || opening?.kind !== "paragraph")
      continue;
    const before = opening.attrs?.spacing?.before;
    if (before === undefined || before <= 0)
      continue;
    result[boundaryIndex + 1] = withParagraphAttrs(opening, {
      spacing: {
        ...opening.attrs?.spacing,
        before: Math.max(0, before - after)
      }
    });
  }
  return result;
}
function coalesceTrailingPageBreakBeforeContinuousSection(blocks, splitPageBreakAndParagraphMark, marks) {
  if (splitPageBreakAndParagraphMark) {
    return [...blocks];
  }
  const result = [];
  for (let index = 0;index < blocks.length; index += 1) {
    const block = blocks[index];
    const carrier = blocks[index + 1];
    const section = blocks[index + 2];
    const isLegacyGeneratedCarrier = block?.kind === "pageBreak" && carrier?.kind === "paragraph" && carrier.runs.length === 0 && block.pmStart !== undefined && block.pmStart === carrier.pmStart && carrier.pmStart === carrier.pmEnd;
    const isInlineParagraphMarkCarrier = block?.kind === "pageBreak" && carrier?.kind === "paragraph" && carrier.runs.length === 0 && block.pmEnd !== undefined && carrier.pmStart === block.pmEnd && carrier.pmEnd === block.pmEnd + 1;
    const isUnresolvedInsertion = block?.kind === "pageBreak" && block.isInsertion === true;
    if (block?.kind === "pageBreak" && !isUnresolvedInsertion && carrier?.kind === "sectionBreak" && carrier.type === "continuous" && marks.get(carrier.id)?.projection !== "omitted") {
      continue;
    }
    if (block?.kind === "pageBreak" && !isUnresolvedInsertion && (isLegacyGeneratedCarrier || isInlineParagraphMarkCarrier) && section?.kind === "sectionBreak" && section.type === "continuous" && marks.get(section.id)?.projection !== "omitted") {
      index += 1;
      continue;
    }
    if (block) {
      result.push(block);
    }
  }
  return result;
}
function readFinalSectionStart(doc) {
  return parseSectionBreakType(doc.attrs["_finalSectionStart"]) ?? undefined;
}
var griddedBlocks = new WeakMap;
function applySectionDocumentGrid(blocks, { finalLinePitchTwips, tableCellLinePitch }) {
  const result = [...blocks];
  let sectionStart = 0;
  const stampSection = (end, linePitchTwips) => {
    if (linePitchTwips === undefined || linePitchTwips <= 0) {
      return;
    }
    const linePitch = twipsToPixels(linePitchTwips);
    const stampBlock = (block) => {
      const stamped = griddedBlocks.get(block);
      if (stamped !== undefined && stamped.linePitch === linePitch && stamped.tableCellLinePitch === tableCellLinePitch) {
        return stamped.block;
      }
      const gridded = stampBlockWithoutMemo(block);
      griddedBlocks.set(block, {
        linePitch,
        tableCellLinePitch,
        block: gridded
      });
      return gridded;
    };
    const stampBlockWithoutMemo = (block) => {
      if (block.kind === "paragraph") {
        return withParagraphAttrs(block, { documentGridLinePitch: linePitch });
      }
      if (block.kind !== "table" || tableCellLinePitch !== "sectionGrid") {
        return block;
      }
      return {
        ...block,
        rows: block.rows.map((row) => ({
          ...row,
          cells: row.cells.map((cell) => ({
            ...cell,
            blocks: cell.blocks.map(stampBlock)
          }))
        }))
      };
    };
    for (let index = sectionStart;index < end; index += 1) {
      const block = result[index];
      if (!block) {
        continue;
      }
      result[index] = stampBlock(block);
    }
  };
  for (let index = 0;index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block?.kind !== "sectionBreak") {
      continue;
    }
    stampSection(index, block.documentGridLinePitchTwips);
    sectionStart = index + 1;
  }
  stampSection(blocks.length, finalLinePitchTwips);
  return result;
}
export {
  applySectionDocumentGrid,
  applySectionStartsToBoundaries,
  coalesceTrailingPageBreakBeforeContinuousSection,
  getLastMapKey,
  readFinalSectionStart
};
