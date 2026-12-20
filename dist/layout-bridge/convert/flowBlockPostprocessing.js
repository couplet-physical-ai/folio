// src/layout-bridge/convert/flowBlockPostprocessing.ts
import { headingLevelOf } from "@stll/docx-core/model";
import {
  readTextBoxAnchorBlockId,
  recordTextBoxAnchorBlockId
} from "../../layout-engine/measure/textBoxAnchor.js";
import {
  getTextBoxGroupId,
  setTextBoxGroupId
} from "../../layout-engine/textBoxGroup.js";
import {
  getParagraphFrame,
  setParagraphFrame
} from "../../utils/paragraphFrame.js";
import { hasVisibleParagraphPayload } from "./paragraphConversion.js";
function withParagraphAttrs(block, attrs) {
  const replaced = {
    ...block,
    attrs: { ...block.attrs, ...attrs }
  };
  const frame = getParagraphFrame(block);
  if (frame !== undefined)
    setParagraphFrame(replaced, frame);
  return replaced;
}
function isPaintlessTerminalParagraph(block) {
  if (block?.kind !== "paragraph" || block.runs.length !== 0) {
    return false;
  }
  const attrs = block.attrs;
  if (attrs?.suppressEmptyParagraphHeight === false) {
    return false;
  }
  return !(attrs?.listMarker !== undefined && !attrs.listMarkerHidden || attrs?.borders?.top || attrs?.borders?.bottom || attrs?.borders?.left || attrs?.borders?.right || attrs?.borders?.between || attrs?.borders?.bar || attrs?.shading || attrs?.spacingExplicit?.before || attrs?.spacingExplicit?.after || attrs?.pageBreakBefore || attrs?.renderedPageBreakBefore);
}
function suppressFinalEmptyParagraphAfterTable(blocks) {
  let suffixStart = blocks.length;
  while (suffixStart > 0 && isPaintlessTerminalParagraph(blocks[suffixStart - 1])) {
    suffixStart -= 1;
  }
  if (suffixStart === blocks.length || suffixStart === 0 || blocks[suffixStart - 1]?.kind !== "table") {
    return;
  }
  const finalBlock = blocks.at(-1);
  if (isPaintlessTerminalParagraph(finalBlock)) {
    blocks[blocks.length - 1] = withParagraphAttrs(finalBlock, {
      suppressEmptyParagraphHeight: true
    });
  }
}
function suppressFinalParagraphInRepeatedEmptySuffix(blocks) {
  let suffixStart = blocks.length;
  while (suffixStart > 0 && isPaintlessTerminalParagraph(blocks[suffixStart - 1])) {
    suffixStart -= 1;
  }
  if (suffixStart === 0 || blocks.length - suffixStart < 2 || blocks[suffixStart - 1]?.kind === "table") {
    return;
  }
  const finalBlock = blocks.at(-1);
  if (isPaintlessTerminalParagraph(finalBlock)) {
    blocks[blocks.length - 1] = withParagraphAttrs(finalBlock, {
      suppressEmptyParagraphHeight: true
    });
  }
}
function suppressEmptyInlineTextBoxHosts(blocks) {
  const anchors = new Map;
  for (const block of blocks) {
    if (block.kind !== "textBox")
      continue;
    const id = readTextBoxAnchorBlockId(block);
    if (id !== undefined) {
      anchors.set(id, (anchors.get(id) ?? 0) + 1);
    }
  }
  if (!anchors.size)
    return;
  for (const [index, host] of blocks.entries()) {
    if (host.kind !== "paragraph" || host.runs.length || anchors.get(host.id) !== 1)
      continue;
    const box = blocks[index + 1];
    if (box?.kind !== "textBox" || readTextBoxAnchorBlockId(box) !== host.id || box.position !== undefined || (box.wrapType ?? "inline") !== "inline" || (box.displayMode ?? "inline") !== "inline" || box.hostParagraph !== undefined || getParagraphFrame(host) !== undefined)
      continue;
    const attrs = host.attrs ?? {};
    if (attrs.suppressEmptyParagraphHeight !== undefined || hasVisibleParagraphPayload(attrs) || attrs.pageBreakBefore || attrs.renderedPageBreakBefore)
      continue;
    const { spacing, alignment, indent } = attrs;
    blocks[index] = withParagraphAttrs(host, {
      suppressEmptyParagraphHeight: true,
      ...spacing && { spacing: { ...spacing, after: 0 } },
      ...spacing?.before !== undefined && {
        spacingExplicit: { ...attrs.spacingExplicit, before: true }
      }
    });
    const replaced = {
      ...box,
      hostParagraph: {
        ...alignment !== undefined && { alignment },
        ...indent !== undefined && { indent },
        ...spacing?.after !== undefined && {
          spacing: { after: spacing.after }
        }
      }
    };
    const group = getTextBoxGroupId(box);
    if (group !== undefined)
      setTextBoxGroupId(replaced, group);
    recordTextBoxAnchorBlockId(replaced, host.id);
    blocks[index + 1] = replaced;
  }
}
function reserveLeadingEmptyOutlineHeight(blocks) {
  const firstBlock = blocks.at(0);
  if (firstBlock?.kind !== "paragraph" || firstBlock.runs.length !== 0 || firstBlock.attrs?.suppressEmptyParagraphHeight === true || headingLevelOf(firstBlock.attrs?.outlineLevel) !== 0) {
    return;
  }
  blocks[0] = withParagraphAttrs(firstBlock, {
    reserveEmptyOutlineHeight: true
  });
}
function sdtGroupStacksEqual(a, b) {
  const lenA = a?.length ?? 0;
  const lenB = b?.length ?? 0;
  if (lenA !== lenB) {
    return false;
  }
  if (lenA === 0) {
    return true;
  }
  for (let i = 0;i < lenA; i++) {
    if (a?.[i]?.pmPos !== b?.[i]?.pmPos) {
      return false;
    }
  }
  return true;
}
function mergeRunInParagraphs(blocks) {
  const out = [];
  for (let i = 0;i < blocks.length; i++) {
    let current = blocks[i];
    if (!current) {
      continue;
    }
    while (current.kind === "paragraph" && current.attrs?.runInWithNext && i + 1 < blocks.length) {
      const next = blocks[i + 1];
      if (!next || next.kind !== "paragraph") {
        break;
      }
      const a = current;
      const b = next;
      if (!sdtGroupStacksEqual(a.sdtGroups, b.sdtGroups)) {
        break;
      }
      const mergedAttrs = { ...a.attrs };
      if (b.attrs?.spacing?.after !== undefined) {
        mergedAttrs.spacing = {
          ...mergedAttrs.spacing,
          after: b.attrs.spacing.after
        };
      }
      if (b.attrs?.runInWithNext) {
        mergedAttrs.runInWithNext = true;
      } else {
        delete mergedAttrs.runInWithNext;
      }
      const merged = {
        ...a,
        runs: [...a.runs, ...b.runs],
        attrs: mergedAttrs
      };
      const mergedPmEnd = b.pmEnd ?? a.pmEnd;
      if (mergedPmEnd !== undefined) {
        merged.pmEnd = mergedPmEnd;
      }
      current = merged;
      i += 1;
    }
    out.push(current);
  }
  return out;
}
export {
  mergeRunInParagraphs,
  reserveLeadingEmptyOutlineHeight,
  suppressEmptyInlineTextBoxHosts,
  suppressFinalEmptyParagraphAfterTable,
  suppressFinalParagraphInRepeatedEmptySuffix,
  withParagraphAttrs
};
