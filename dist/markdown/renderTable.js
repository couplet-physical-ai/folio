// src/markdown/renderTable.ts
import {
  ALT_CHUNK_READER_DIAGNOSTIC,
  isAltChunkMarkup
} from "../docx/altChunk.js";
import { getHyperlinkRuns } from "../docx/hyperlinkParser.js";
import {
  isOpaqueNestedRowMarkup,
  OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC,
  opaqueRevisionCarrierName
} from "../docx/opaqueCarrier.js";
import {
  RELATIONSHIP_TYPES,
  resolveRelationshipIdOfType
} from "../docx/relsParser.js";
import { calculateRowSpans } from "../docx/verticalMergeProjection.js";
import { decodeOoxmlSymbolCharacter } from "../utils/ooxmlSymbol.js";
import { countParagraphList } from "./countParagraphList.js";
import { escapeTableCell, inlineBreaksToHtml } from "./escape.js";
import { registerImage } from "./images.js";
import { numberNoteReference, pushWarning } from "./internals.js";
import { renderParagraph } from "./renderParagraph.js";
function renderTable(ctx, pkg, table) {
  const { rows } = table;
  const diagnostics = [
    ...preservedCarrierDiagnostics(table.preserved?.children),
    ...rows.flatMap((row) => preservedCarrierDiagnostics(row.preserved?.children))
  ];
  if (!rows.length) {
    return diagnostics.join(`
`);
  }
  const rendered = needsHtmlFallback(rows) ? renderHtmlTable(ctx, pkg, table, true) : renderGfmTable(ctx, pkg, rows, true);
  return [rendered, ...diagnostics].filter(Boolean).join(`

`);
}
var preservedCarrierDiagnostics = (children) => (children ?? []).flatMap(({ xml }) => {
  if (isAltChunkMarkup(xml)) {
    return [ALT_CHUNK_READER_DIAGNOSTIC];
  }
  if (opaqueRevisionCarrierName(xml) !== undefined) {
    return [OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC];
  }
  return isOpaqueNestedRowMarkup(xml) ? ["[Unsupported nested w:tr content]"] : [];
});
function needsHtmlFallback(rows) {
  for (const row of rows) {
    for (const cell of row.cells) {
      if ((cell.formatting?.gridSpan ?? 1) > 1) {
        return true;
      }
      if (cell.formatting?.vMerge) {
        return true;
      }
      if (containsTable(cell.content)) {
        return true;
      }
    }
  }
  return false;
}
var containsTable = (blocks) => blocks.some((block) => block.type === "table" || block.type === "blockSdt" && containsTable(block.content));
function renderGfmTable(ctx, pkg, rows, firstRowIsHeader) {
  const cellTexts = rows.map((row) => renderGfmRow(ctx, pkg, row));
  let maxCols = 0;
  for (const cells of cellTexts) {
    if (cells.length > maxCols) {
      maxCols = cells.length;
    }
  }
  if (!maxCols) {
    return "";
  }
  const padded = cellTexts.map((row) => {
    const filled = row.slice();
    while (filled.length < maxCols) {
      filled.push("");
    }
    return filled;
  });
  const separator = `| ${Array.from({ length: maxCols }, () => "---").join(" | ")} |`;
  const lines = [];
  if (firstRowIsHeader) {
    const [header, ...body] = padded;
    if (header) {
      lines.push(toRowLine(header));
    }
    lines.push(separator);
    for (const row of body) {
      lines.push(toRowLine(row));
    }
  } else {
    lines.push(`| ${Array.from({ length: maxCols }, () => "").join(" | ")} |`);
    lines.push(separator);
    for (const row of padded) {
      lines.push(toRowLine(row));
    }
  }
  return lines.join(`
`);
}
function toRowLine(cells) {
  return `| ${cells.join(" | ")} |`;
}
function renderGfmRow(ctx, pkg, row) {
  const out = [];
  for (const cell of row.cells) {
    out.push(renderGfmCell(ctx, pkg, cell));
  }
  return out;
}
function renderGfmCell(ctx, pkg, cell) {
  ctx.listIndentWidths = [];
  const blocks = [];
  const renderBlocks = (content) => {
    for (const item of content) {
      switch (item.type) {
        case "paragraph": {
          const md = renderParagraph(ctx, pkg, item, "tableCell");
          if (md.trim()) {
            blocks.push(md);
          }
          break;
        }
        case "blockSdt":
        case "blockCustomXml":
          renderBlocks(item.content);
          break;
        case "table":
          break;
        case "preservedBlock":
          if (isAltChunkMarkup(item.xml)) {
            blocks.push(item.readerText === undefined ? ALT_CHUNK_READER_DIAGNOSTIC : `${ALT_CHUNK_READER_DIAGNOSTIC}
${item.readerText}`);
          } else if (opaqueRevisionCarrierName(item.xml) !== undefined) {
            blocks.push(OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC);
          } else if (isOpaqueNestedRowMarkup(item.xml)) {
            blocks.push("[Unsupported nested w:tr content]");
          }
          break;
        case "bookmarkStart":
        case "bookmarkEnd":
        case "commentRangeStart":
        case "commentRangeEnd":
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          break;
        default: {
          const unsupported = item;
          return unsupported;
        }
      }
    }
  };
  renderBlocks(cell.content);
  return escapeTableCell(blocks.join(`
`));
}
function renderHtmlTable(ctx, pkg, table, firstRowIsHeader) {
  const rowSpans = calculateRowSpans(table);
  const out = ["<table>"];
  for (const [rowIdx, row] of table.rows.entries()) {
    const tag = firstRowIsHeader && rowIdx === 0 ? "th" : "td";
    out.push("  <tr>");
    let gridCol = row.formatting?.gridBefore ?? 0;
    for (const cell of row.cells) {
      const colspan = cell.formatting?.gridSpan ?? 1;
      const span = rowSpans.get(`${rowIdx}-${gridCol}`);
      gridCol += colspan;
      if (span?.skip === true) {
        continue;
      }
      const rowspan = span?.rowSpan ?? 1;
      const attrs = [];
      if (colspan > 1) {
        attrs.push(`colspan="${colspan}"`);
      }
      if (rowspan > 1) {
        attrs.push(`rowspan="${rowspan}"`);
      }
      const attrStr = attrs.length ? ` ${attrs.join(" ")}` : "";
      out.push(`    <${tag}${attrStr}>${renderHtmlCell(ctx, pkg, cell)}</${tag}>`);
    }
    out.push("  </tr>");
  }
  out.push("</table>");
  return out.join(`
`);
}
function renderHtmlCell(ctx, pkg, cell) {
  const parts = [];
  const renderBlocks = (content) => {
    for (const item of content) {
      switch (item.type) {
        case "paragraph": {
          const inner = renderHtmlInline(ctx, pkg, item.content, item.paraId);
          const { visibleList, label } = countParagraphList(ctx, pkg, item);
          const marker = visibleList === undefined || label === undefined ? "" : escapeHtml(visibleList.isBullet ? "-" : label);
          const paragraph = marker && inner ? `${marker} ${inner}` : marker || inner;
          if (paragraph)
            parts.push(paragraph);
          break;
        }
        case "table": {
          const nested = renderHtmlTable(ctx, pkg, item, true);
          if (nested) {
            parts.push(nested);
          }
          break;
        }
        case "blockSdt":
        case "blockCustomXml":
          renderBlocks(item.content);
          break;
        case "preservedBlock":
          if (isAltChunkMarkup(item.xml)) {
            parts.push(item.readerText === undefined ? ALT_CHUNK_READER_DIAGNOSTIC : `${ALT_CHUNK_READER_DIAGNOSTIC} ${inlineBreaksToHtml(escapeHtml(item.readerText))}`);
          } else if (opaqueRevisionCarrierName(item.xml) !== undefined) {
            parts.push(OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC);
          } else if (isOpaqueNestedRowMarkup(item.xml)) {
            parts.push("[Unsupported nested w:tr content]");
          }
          break;
        case "bookmarkStart":
        case "bookmarkEnd":
        case "commentRangeStart":
        case "commentRangeEnd":
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          break;
        default: {
          const unsupported = item;
          return unsupported;
        }
      }
    }
  };
  renderBlocks(cell.content);
  return parts.join("<br>");
}
function escapeHtml(text) {
  return text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");
}
function renderHtmlInline(ctx, pkg, content, paraId) {
  let out = "";
  for (const item of content) {
    switch (item.type) {
      case "run":
        out += renderHtmlRun(ctx, pkg, item, paraId);
        break;
      case "hyperlink":
        out += renderHtmlHyperlink(ctx, pkg, item, paraId);
        break;
      case "insertion":
      case "moveTo": {
        const inner = renderHtmlChildren(ctx, pkg, item.content, paraId);
        out += ctx.opts.trackedChanges === "annotate" ? `<ins>${inner}</ins>` : inner;
        break;
      }
      case "deletion":
      case "moveFrom":
        if (ctx.opts.trackedChanges === "annotate") {
          out += `<del>${renderHtmlChildren(ctx, pkg, item.content, paraId)}</del>`;
        }
        break;
      case "simpleField":
      case "complexField": {
        const runs = item.type === "simpleField" ? item.content : item.fieldResult;
        out += renderHtmlChildren(ctx, pkg, runs, paraId);
        break;
      }
      case "inlineSdt":
      case "inlineWrapper":
        out += renderHtmlInline(ctx, pkg, item.content, paraId);
        break;
      case "mathEquation":
        if (item.plainText) {
          out += escapeHtml(item.plainText);
        }
        break;
      default:
        break;
    }
  }
  return out;
}
function renderHtmlChildren(ctx, pkg, children, paraId) {
  return children.map((child) => {
    switch (child.type) {
      case "run":
        return renderHtmlRun(ctx, pkg, child, paraId);
      case "hyperlink":
        return renderHtmlHyperlink(ctx, pkg, child, paraId);
      case "mathEquation":
        return child.plainText ? escapeHtml(child.plainText) : "";
      case "inlineWrapper":
      case "inlineSdt":
      case "simpleField":
      case "complexField":
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        return renderHtmlInline(ctx, pkg, [child], paraId);
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "commentReference":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
      case "preservedInline":
        return "";
      default: {
        const unrendered = child;
        return unrendered;
      }
    }
  }).join("");
}
function renderHtmlRun(ctx, pkg, run, paraId) {
  if (run.formatting?.hidden) {
    return "";
  }
  let text = "";
  for (const item of run.content) {
    switch (item.type) {
      case "text":
        text += escapeHtml(item.text);
        break;
      case "tab":
        text += "\t";
        break;
      case "break":
        if (item.breakType !== "page")
          text += "<br>";
        break;
      case "symbol":
        text += escapeHtml(decodeOoxmlSymbolCharacter(item.char) ?? item.char);
        break;
      case "noBreakHyphen":
        text += "&#8209;";
        break;
      case "preservedXml":
        text += escapeHtml(item.text);
        break;
      case "softHyphen":
        break;
      case "drawing": {
        const ref = resolveRelationshipIdOfType(pkg?.relationships, item.image.rId, RELATIONSHIP_TYPES.image);
        const media = ref.status === "resolved" ? pkg?.media?.get(ref.relationship.target) : undefined;
        if (media) {
          const reg = registerImage(ctx, media, item.image, paraId);
          const alt = reg.alt ? escapeHtml(reg.alt) : "";
          text += `<img src="${escapeHtml(reg.virtualPath)}" alt="${alt}">`;
          break;
        }
        if (item.image.src) {
          const alt = escapeHtml(item.image.alt ?? item.image.title ?? item.image.filename ?? "");
          text += `<img src="${escapeHtml(item.image.src)}" alt="${alt}">`;
          break;
        }
        pushWarning(ctx, `image rId=${item.image.rId ?? "(absent)"} not resolvable`);
        break;
      }
      case "footnoteRef":
      case "endnoteRef": {
        if (ctx.opts.footnotes === "strip") {
          break;
        }
        const marker = numberNoteReference(ctx, item.type === "endnoteRef" ? "endnote" : "footnote", item.id);
        text += `<sup>${marker}</sup>`;
        break;
      }
      case "noteMarker":
        break;
      default:
        break;
    }
  }
  if (!text) {
    return "";
  }
  const f = run.formatting;
  if (!f) {
    return text;
  }
  if (f.bold) {
    text = `<strong>${text}</strong>`;
  }
  if (f.italic) {
    text = `<em>${text}</em>`;
  }
  if (f.strike) {
    text = `<s>${text}</s>`;
  }
  if (f.underline?.style && f.underline.style !== "none") {
    text = `<u>${text}</u>`;
  }
  return text;
}
function renderHtmlHyperlink(ctx, pkg, link, paraId) {
  const inner = getHyperlinkRuns(link).map((run) => renderHtmlRun(ctx, pkg, run, paraId)).join("");
  if (!inner) {
    return "";
  }
  const href = link.href ?? (link.anchor ? `#${link.anchor}` : "");
  if (!href) {
    return inner;
  }
  return `<a href="${escapeHtml(href)}">${inner}</a>`;
}
export {
  renderTable
};
