// src/docx/runConsolidator.ts
import { mergeRunContent, runsMergeable } from "@stll/docx-core/ops";
import { cloneParagraphWithPropertySource } from "./paragraphPropertySource.js";
import { runHoldsPayload } from "./runPayload.js";
import {
  formattingEquals,
  isTextOnlyRun,
  runsMergeable as runsMergeable2
} from "@stll/docx-core/ops";
function consolidateRuns(runs) {
  if (runs.length <= 1) {
    return runs;
  }
  const result = [];
  let current = null;
  for (const run of runs) {
    if (!runHoldsPayload(run)) {
      if (current !== null) {
        result.push(current);
        current = null;
      }
      result.push(run);
      continue;
    }
    if (current === null) {
      current = { ...run, content: [...run.content] };
      continue;
    }
    if (runsMergeable(current, run)) {
      current = {
        ...current,
        content: mergeRunContent(current.content, run.content)
      };
    } else {
      result.push(current);
      current = { ...run, content: [...run.content] };
    }
  }
  if (current !== null) {
    result.push(current);
  }
  return result;
}
function consolidateParagraphContent(content) {
  const result = [];
  const pendingRuns = [];
  function flushRuns() {
    if (pendingRuns.length > 0) {
      const consolidated = consolidateRuns(pendingRuns);
      result.push(...consolidated);
      pendingRuns.length = 0;
    }
  }
  for (const item of content) {
    if (item.type === "run") {
      pendingRuns.push(item);
    } else {
      flushRuns();
      if (item.type === "hyperlink") {
        const hyperlink = {
          ...item,
          children: consolidateParagraphContent(item.children)
        };
        result.push(hyperlink);
      } else {
        result.push(item);
      }
    }
  }
  flushRuns();
  return result;
}
function consolidateParagraph(paragraph) {
  if (paragraph.content.length === 0) {
    return paragraph;
  }
  return cloneParagraphWithPropertySource(paragraph, {
    content: consolidateParagraphContent(paragraph.content)
  });
}
function countRuns(paragraph) {
  let count = 0;
  function countInContent(content) {
    for (const item of content) {
      if (item.type === "run") {
        count++;
      } else if (item.type === "hyperlink") {
        countInContent(item.children);
      }
    }
  }
  countInContent(paragraph.content);
  return count;
}
function getConsolidationStats(originalParagraphs, consolidatedParagraphs) {
  const originalCount = originalParagraphs.reduce((sum, p) => sum + countRuns(p), 0);
  const consolidatedCount = consolidatedParagraphs.reduce((sum, p) => sum + countRuns(p), 0);
  const reduction = originalCount > 0 ? (originalCount - consolidatedCount) / originalCount * 100 : 0;
  return {
    originalRunCount: originalCount,
    consolidatedRunCount: consolidatedCount,
    reductionPercentage: Math.round(reduction * 10) / 10
  };
}
export {
  consolidateParagraph,
  consolidateParagraphContent,
  consolidateRuns,
  countRuns,
  formattingEquals,
  getConsolidationStats,
  isTextOnlyRun,
  runsMergeable2 as runsMergeable
};
