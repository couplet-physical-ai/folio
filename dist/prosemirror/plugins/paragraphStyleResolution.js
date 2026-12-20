// src/prosemirror/plugins/paragraphStyleResolution.ts
import { isHistoryTransaction } from "prosemirror-history";
import { TableMap } from "prosemirror-tables";
import { Mapping } from "prosemirror-transform";
import { resolveTableLook } from "../../docx/tableLook.js";
import { tableOfContentsStyleLevel } from "../../utils/tableOfContentsStyle.js";
import {
  expectParagraphAttrs,
  expectTableAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs
} from "../attrs/index.js";
import { setAutospacingBaseValue } from "../autospacingBase.js";
import { directionToAuthoredBidi } from "../paragraphDirection.js";
import {
  paragraphStyleCascadeAttrs,
  tableCellParagraphOverlay
} from "../styles/paragraphStyleCascade.js";
import { listAttrsFromResolvedStyle } from "../styles/resolvedStyleAttrs.js";
import {
  tableCellStyleRegions,
  tableStyleHeaderRows
} from "../styles/tableStyleRegions.js";
var changedRanges = (transactions) => {
  const ranges = [];
  const maps = transactions.flatMap((transaction) => transaction.mapping.maps);
  let offset = 0;
  for (const transaction of transactions) {
    const own = transaction.mapping.maps.length;
    if (transaction.docChanged && !isHistoryTransaction(transaction)) {
      for (const [index, map] of transaction.mapping.maps.entries()) {
        const following = new Mapping(maps.slice(offset + index + 1));
        map.forEach((_oldFrom, _oldTo, from, to) => {
          ranges.push([following.map(from, -1), following.map(to, 1)]);
        });
      }
    }
    offset += own;
  }
  return ranges;
};
var statedFormatting = (attrs) => {
  const formatting = {};
  const copy = (key) => {
    const value = attrs[key];
    if (value !== null && value !== undefined) {
      Reflect.set(formatting, key, value);
    }
  };
  copy("alignment");
  copy("spaceBefore");
  copy("spaceAfter");
  copy("lineSpacing");
  copy("lineSpacingRule");
  copy("snapToGrid");
  copy("indentLeft");
  copy("indentRight");
  copy("indentFirstLine");
  if (attrs.indentFirstLine !== null && attrs.indentFirstLine !== undefined) {
    copy("hangingIndent");
  }
  copy("borders");
  copy("shading");
  copy("tabs");
  copy("kinsoku");
  copy("autoSpaceDE");
  copy("autoSpaceDN");
  copy("overflowPunctuation");
  copy("suppressAutoHyphens");
  copy("pageBreakBefore");
  copy("keepNext");
  copy("keepLines");
  copy("widowControl");
  copy("contextualSpacing");
  copy("runInWithNext");
  copy("outlineLevel");
  copy("numPr");
  const bidi = directionToAuthoredBidi(attrs.direction);
  if (bidi !== undefined) {
    formatting.bidi = bidi;
  }
  return formatting;
};
var isUnset = (value) => value === null || value === undefined;
var cascadePatch = (node, resolver, tableParagraphOverlay, numbering) => {
  const attrs = expectParagraphAttrs(node);
  const styleId = attrs.styleId ?? undefined;
  const formatting = statedFormatting(attrs);
  const { attrs: cascade, stylePpr } = paragraphStyleCascadeAttrs({
    styleId,
    formatting,
    styleResolver: resolver,
    tableParagraphOverlay,
    includeParagraphMarkRunProperties: false
  });
  const patch = {};
  const fill = (key) => {
    const value = cascade[key];
    if (!isUnset(value) && isUnset(attrs[key])) {
      patch[key] = value;
    }
  };
  const lineProvenance = attrs.lineSpacingExplicit;
  const filledSides = {
    before: !attrs.spacingExplicit?.before && isUnset(attrs.spaceBefore),
    after: !attrs.spacingExplicit?.after && isUnset(attrs.spaceAfter)
  };
  if (filledSides.before) {
    fill("spaceBefore");
  }
  if (filledSides.after) {
    fill("spaceAfter");
  }
  if (lineProvenance !== "value" && lineProvenance !== "both" && lineProvenance !== true) {
    fill("lineSpacing");
  }
  if (lineProvenance !== "rule" && lineProvenance !== "both" && lineProvenance !== true) {
    fill("lineSpacingRule");
  }
  for (const key of [
    "spacingFromDocDefaults",
    "spacingFromImplicitDefaultStyle"
  ]) {
    const inherited = cascade[key];
    const side = {
      ...inherited?.before && filledSides.before ? { before: true } : {},
      ...inherited?.after && filledSides.after ? { after: true } : {}
    };
    if (side.before || side.after) {
      patch[key] = { ...attrs[key], ...side };
    }
  }
  if (isUnset(attrs.indentFirstLine) && attrs.hangingIndent !== true) {
    fill("indentFirstLine");
    if (cascade.hangingIndent === true) {
      patch.hangingIndent = true;
    }
  }
  for (const key of [
    "alignment",
    "alignmentFromStyle",
    "_resolvedFormatting",
    "snapToGrid",
    "indentLeft",
    "indentRight",
    "borders",
    "shading",
    "tabs",
    "kinsoku",
    "autoSpaceDE",
    "autoSpaceDN",
    "overflowPunctuation",
    "suppressAutoHyphens",
    "pageBreakBefore",
    "keepNext",
    "keepLines",
    "widowControl",
    "contextualSpacing",
    "runInWithNext",
    "outlineLevel",
    "direction",
    "defaultTextFormatting"
  ]) {
    fill(key);
  }
  if (styleId !== undefined && isUnset(attrs._tableOfContentsLevel)) {
    const styleName = resolver.getStyle(styleId)?.name;
    const level = tableOfContentsStyleLevel({
      styleId,
      ...styleName ? { styleName } : {}
    });
    if (level !== undefined) {
      patch._tableOfContentsLevel = level;
    }
  }
  if (stylePpr?.numPr?.kind === "reference" && isUnset(attrs.numPr) && isUnset(attrs.numPrFromStyle)) {
    const listAttrs = listAttrsFromResolvedStyle({ paragraphFormatting: stylePpr }, numbering());
    const takesLevelIndent = {
      indentLeft: isUnset(attrs.indentLeft) && patch.indentLeft === undefined,
      indentFirstLine: isUnset(attrs.indentFirstLine) && attrs.hangingIndent !== true && patch.indentFirstLine === undefined
    };
    takesLevelIndent["hangingIndent"] = takesLevelIndent["indentFirstLine"] === true;
    for (const [key, value] of Object.entries(listAttrs ?? {})) {
      if (takesLevelIndent[key] === false) {
        continue;
      }
      Reflect.set(patch, key, value);
    }
  }
  const autospacingBase = {};
  if (stylePpr?.beforeAutospacing && patch.spaceBefore !== undefined) {
    setAutospacingBaseValue(autospacingBase, "before", patch.spaceBefore);
  }
  if (stylePpr?.afterAutospacing && patch.spaceAfter !== undefined) {
    setAutospacingBaseValue(autospacingBase, "after", patch.spaceAfter);
  }
  if (Object.keys(autospacingBase).length > 0) {
    patch._autospacingBase = { ...attrs._autospacingBase, ...autospacingBase };
  }
  return Object.keys(patch).length > 0 ? patch : null;
};
var headerRowsByTable = new WeakMap;
var cellStyleRegions = ($pos, depth) => {
  const table = $pos.node(depth - 2);
  const row = $pos.node(depth - 1);
  const map = TableMap.get(table);
  const cellPos = $pos.before(depth) - $pos.start(depth - 2);
  const rect = map.findCell(cellPos);
  const look = resolveTableLook(expectTableAttrs(table).look ?? undefined);
  let headerRows = headerRowsByTable.get(table);
  if (headerRows === undefined) {
    headerRows = tableStyleHeaderRows({
      look,
      totalRows: table.childCount,
      repeats: (index) => expectTableRowAttrs(table.child(index)).isHeader === true
    });
    headerRowsByTable.set(table, headerRows);
  }
  return tableCellStyleRegions({
    look,
    rowIndex: rect.top,
    totalRows: map.height,
    headerRows,
    column: rect.left,
    colspan: rect.right - rect.left,
    totalColumns: map.width,
    rowConditionalFormat: expectTableRowAttrs(row)._originalFormatting?.conditionalFormat,
    cellConditionalFormat: expectTableCellAttrs($pos.node(depth))._originalFormatting?.conditionalFormat
  });
};
var cellParagraphOverlay = ($pos, resolver) => {
  for (let depth = $pos.depth;depth > 0; depth -= 1) {
    const ancestor = $pos.node(depth);
    const role = ancestor.type.spec["tableRole"];
    if (role === "cell" || role === "header_cell") {
      const table = $pos.node(depth - 2);
      const styleId = table.attrs["styleId"];
      return tableCellParagraphOverlay(resolver, typeof styleId === "string" ? styleId : null, cellStyleRegions($pos, depth));
    }
    if (ancestor.type.name === "textBox") {
      return;
    }
  }
  return;
};
var resolveEditedParagraphStyles = (transactions, state, resolver, numbering) => {
  const ranges = changedRanges(transactions);
  if (ranges.length === 0) {
    return null;
  }
  const tr = state.tr;
  const seen = new Set;
  const docSize = state.doc.content.size;
  for (const [rangeFrom, rangeTo] of ranges) {
    const from = Math.max(0, Math.min(rangeFrom, docSize));
    const to = Math.max(from, Math.min(rangeTo, docSize));
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.type.name !== "paragraph") {
        return !node.isTextblock;
      }
      if (seen.has(pos)) {
        return false;
      }
      seen.add(pos);
      if (node.attrs["_originalFormatting"] !== null) {
        return false;
      }
      const patch = cascadePatch(node, resolver, cellParagraphOverlay(state.doc.resolve(pos), resolver), numbering);
      if (patch) {
        for (const [key, value] of Object.entries(patch)) {
          const current = node.attrs[key];
          if (current !== value && !(isUnset(current) && isUnset(value))) {
            tr.setNodeAttribute(pos, key, value);
          }
        }
      }
      return false;
    });
  }
  return tr.docChanged ? tr : null;
};
export {
  resolveEditedParagraphStyles
};
