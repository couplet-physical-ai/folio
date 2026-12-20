// src/canonical/updateFields.ts
import { panic } from "better-result";
import {
  MAX_TABLE_GRID_COLUMNS,
  numberingLevelHasMarkerSlot
} from "@stll/docx-core/model";
import {
  DOCUMENT_OP_TYPES,
  freshLeasedIds,
  ID_LEASE_KINDS,
  OP_STORIES,
  packageHoldsRevisionId,
  paragraphsThroughTextBoxes,
  sourceRevisionIds
} from "@stll/docx-core/ops";
import {
  computePageNumber,
  formatDate,
  getFormatSwitch,
  parseFieldInstruction
} from "../docx/fieldParser.js";
import { cloneParagraphWithPropertySource } from "../docx/paragraphPropertySource.js";
import { withInlineContentRewritten } from "../docx/paragraphTraversal.js";
import {
  applyTextFormatSwitch,
  evaluateCompareField,
  evaluateFormulaExpression,
  evaluateIfField
} from "../fields/expressionEvaluator.js";
import { localeDate, localeTime } from "../fields/fieldClock.js";
import { formatRelativePosition } from "../fields/relativePositionLabels.js";
import { sectionStartAdvanceOf } from "../layout-engine/section-breaks.js";
var MAX_UPDATE_PASSES = 3;
var MAX_NESTED_FIELD_DEPTH = 8;
var isField = (item) => item.type === "simpleField" || item.type === "complexField";
var isRemoval = (item) => item.type === "deletion" || item.type === "moveFrom";
function isFieldUpdateBlocked(document) {
  const protection = document.package.settings?.documentProtection;
  if (!protection?.enforcement)
    return false;
  return protection.edit === "readOnly" || protection.edit === "comments" || protection.edit === "forms";
}
function isFieldUpdateTracked(document, editingMode) {
  if (editingMode === "suggesting")
    return true;
  const settings = document.package.settings;
  if (settings?.enforcedReview === "trackedChanges")
    return true;
  return settings?.documentProtection?.enforcement === true && settings.documentProtection.edit === "trackedChanges";
}
var runText = (run) => run.content.map((child) => {
  if (child.type === "text")
    return child.text;
  if (child.type === "tab")
    return "\t";
  return "";
}).join("");
var contentVisibleText = (content) => {
  let out = "";
  for (const item of content) {
    out += itemVisibleText(item);
  }
  return out;
};
var itemVisibleText = (item) => {
  if (item.type === "run")
    return runText(item);
  if (isRemoval(item))
    return "";
  if (item.type === "complexField") {
    return item.fieldResult.map(runText).join("");
  }
  const parts = [];
  withInlineContentRewritten(item, (children) => {
    parts.push(contentVisibleText(children));
    return children;
  });
  return parts.join("");
};
var displayTextOf = (field) => field.type === "simpleField" ? contentVisibleText(field.content) : field.fieldResult.map(runText).join("");
var firstRunOf = (items) => {
  for (const item of items) {
    if (item.type === "run")
      return item;
    if (isRemoval(item))
      continue;
    if (item.type === "insertion" || item.type === "moveTo" || item.type === "inlineWrapper" || item.type === "inlineSdt") {
      const nested = firstRunOf(item.content);
      if (nested !== undefined)
        return nested;
    } else if (item.type === "hyperlink") {
      const nested = firstRunOf(item.children);
      if (nested !== undefined)
        return nested;
    }
  }
  return;
};
var extractLang = (formatting) => formatting?.language?.val ?? formatting?.language?.eastAsia ?? formatting?.language?.bidi;
var resolveFieldLanguage = (field, paragraph, styles) => {
  const resultRun = field.type === "simpleField" ? firstRunOf(field.content) : field.fieldResult.at(0);
  const fromResult = extractLang(resultRun?.formatting);
  if (fromResult)
    return fromResult;
  if (field.type === "complexField") {
    const fromField = extractLang(field.formatting);
    if (fromField)
      return fromField;
    for (const codeRun of field.fieldCode) {
      const fromCode = extractLang(codeRun.formatting);
      if (fromCode)
        return fromCode;
    }
  }
  const fromPara = extractLang(paragraph.formatting?.runProperties);
  if (fromPara)
    return fromPara;
  const styleId = paragraph.formatting?.styleId;
  if (styleId && styles) {
    const style = styles.styles.find((s) => s.styleId === styleId);
    const fromStyle = extractLang(style?.rPr);
    if (fromStyle)
      return fromStyle;
  }
  return extractLang(styles?.docDefaults?.rPr);
};
var resultRun = (field, text) => {
  const first = field.type === "simpleField" ? firstRunOf(field.content) : field.fieldResult.at(0);
  const formatting = first?.formatting ?? (field.type === "complexField" ? field.formatting : undefined);
  return {
    type: "run",
    ...formatting === undefined ? {} : { formatting },
    content: [{ type: "text", text }]
  };
};
var withDisplayText = (field, text) => field.type === "simpleField" ? { ...field, content: [resultRun(field, text)] } : { ...field, fieldResult: [resultRun(field, text)] };
function hasHardPageBreak(paragraph) {
  for (const item of paragraph.content) {
    if (item.type === "run") {
      for (const child of item.content) {
        if (child.type === "break" && child.breakType === "page") {
          return true;
        }
      }
    }
  }
  return false;
}
function buildPageLookupFromLayout(layout) {
  const sectionPageCounts = new Map;
  for (const page of layout.pages) {
    const sec = page.sectionIndex ?? 0;
    sectionPageCounts.set(sec, (sectionPageCounts.get(sec) ?? 0) + 1);
  }
  const pageAtPmStart = (pmStart) => {
    for (const page of layout.pages) {
      for (const fragment of page.fragments) {
        if (fragment.pmStart !== undefined && fragment.pmEnd !== undefined && pmStart >= fragment.pmStart && pmStart < fragment.pmEnd) {
          return {
            page: page.logicalNumber,
            pageFormat: page.logicalNumberFormat,
            sectionIndex: page.sectionIndex ?? 0
          };
        }
      }
    }
    return;
  };
  return {
    pageAtPmStart,
    totalPages: Math.max(layout.pages.length, 1),
    sectionPageCounts
  };
}
function collectParagraphLocations(document, layout, getParagraphPmStart) {
  const locations = [];
  const tableGrids = new Map;
  const layoutLookup = layout && layout.pages.length > 0 && getParagraphPmStart ? buildPageLookupFromLayout(layout) : undefined;
  let order = 0;
  let fallbackPage = 1;
  let sectionIndex = 0;
  const fallbackSectionPages = new Map;
  const recordParagraph = (paragraph, tableCell) => {
    if (paragraph.formatting?.pageBreakBefore && order > 0) {
      fallbackPage += 1;
    }
    const pmStart = paragraph.paraId !== undefined ? getParagraphPmStart?.(paragraph.paraId) : undefined;
    const fromLayout = pmStart !== undefined ? layoutLookup?.pageAtPmStart(pmStart) : undefined;
    const page = fromLayout?.page ?? fallbackPage;
    const sec = fromLayout?.sectionIndex ?? sectionIndex;
    let pagesInSec = fallbackSectionPages.get(sec);
    if (!pagesInSec) {
      pagesInSec = new Set;
      fallbackSectionPages.set(sec, pagesInSec);
    }
    pagesInSec.add(page);
    locations.push({
      paragraph,
      order,
      page,
      pageFormat: fromLayout?.pageFormat,
      sectionIndex: sec,
      ...tableCell !== undefined ? { tableCell } : {}
    });
    order += 1;
    if (hasHardPageBreak(paragraph)) {
      fallbackPage += 1;
    }
    if (paragraph.sectionProperties !== undefined) {
      sectionIndex += 1;
      if (sectionStartAdvanceOf(paragraph.sectionProperties.sectionStart) === "page") {
        fallbackPage += 1;
      }
    }
  };
  const walkBlocks = (blocks, tableCell, cellText) => {
    for (const block of blocks) {
      switch (block.type) {
        case "paragraph":
          recordParagraph(block, tableCell);
          if (cellText) {
            const text = contentVisibleText(block.content).trim();
            if (text)
              cellText.push(text);
          }
          break;
        case "table": {
          const grid = [];
          for (const [r, row] of block.rows.entries()) {
            const gridRow = [];
            let col = row.formatting?.gridBefore ?? 0;
            for (const cell of row.cells) {
              const parts = [];
              walkBlocks(cell.content, { table: block, row: r, col }, parts);
              if (col < MAX_TABLE_GRID_COLUMNS)
                gridRow[col] = parts.join(" ");
              col += Math.max(cell.formatting?.gridSpan ?? 1, 1);
            }
            grid.push(gridRow);
          }
          tableGrids.set(block, grid);
          break;
        }
        case "blockSdt":
        case "blockCustomXml":
          walkBlocks(block.content, tableCell, cellText);
          break;
        default:
          break;
      }
    }
  };
  walkBlocks(document.package.document.content);
  let wordCount = 0;
  let charCount = 0;
  let charWithSpacesCount = 0;
  for (const loc of locations) {
    const text = contentVisibleText(loc.paragraph.content);
    charWithSpacesCount += text.length;
    const nonWs = text.replace(/\s+/gu, "");
    charCount += nonWs.length;
    const trimmed = text.trim();
    if (trimmed.length > 0) {
      wordCount += trimmed.split(/\s+/u).length;
    }
  }
  const sectionPageCounts = new Map;
  if (layoutLookup) {
    for (const [sec, count] of layoutLookup.sectionPageCounts) {
      sectionPageCounts.set(sec, count);
    }
  } else {
    for (const [sec, pages] of fallbackSectionPages) {
      sectionPageCounts.set(sec, pages.size);
    }
  }
  return {
    locations,
    tableGrids,
    stats: {
      totalPages: layoutLookup?.totalPages ?? Math.max(fallbackPage, 1),
      sectionPageCounts,
      wordCount,
      charCount,
      charWithSpacesCount,
      paragraphCount: locations.length
    }
  };
}
function listNumberOf({ listRendering }) {
  if (!listRendering?.marker || listRendering.markerHidden || listRendering.isBullet || !numberingLevelHasMarkerSlot({ numFmt: listRendering.numFmt ?? "decimal" }, listRendering.isLegal))
    return;
  const marker = listRendering.marker.trim();
  return marker.length > 1 && marker.endsWith(".") ? marker.slice(0, -1) : marker;
}
function collectBookmarks(locations) {
  const bookmarks = new Map;
  const active = new Map;
  const visit = (items, loc, inRemoval) => {
    for (const item of items) {
      if (item.type === "bookmarkStart") {
        const entry = { name: item.name, parts: [] };
        active.set(item.id, entry);
        if (!bookmarks.has(item.name)) {
          bookmarks.set(item.name, {
            name: item.name,
            text: "",
            startOrder: loc.order,
            page: loc.page,
            listNumber: listNumberOf(loc.paragraph)
          });
        }
        continue;
      }
      if (item.type === "bookmarkEnd") {
        const closed = active.get(item.id);
        if (closed) {
          active.delete(item.id);
          const info = bookmarks.get(closed.name);
          if (info) {
            info.text = closed.parts.join("").trim();
          }
        }
        continue;
      }
      if (inRemoval || isRemoval(item))
        continue;
      if (item.type === "run") {
        const text = runText(item);
        for (const entry of active.values()) {
          entry.parts.push(text);
        }
      } else if (item.type === "complexField") {
        const text = item.fieldResult.map(runText).join("");
        for (const entry of active.values()) {
          entry.parts.push(text);
        }
      } else {
        withInlineContentRewritten(item, (children) => {
          visit(children, loc, inRemoval);
          return children;
        });
      }
    }
  };
  for (const loc of locations) {
    visit(loc.paragraph.content, loc, false);
    if (active.size > 0) {
      for (const entry of active.values()) {
        if (entry.parts.length > 0) {
          entry.parts.push(" ");
        }
      }
    }
  }
  for (const entry of active.values()) {
    const info = bookmarks.get(entry.name);
    if (info && info.text.length === 0) {
      info.text = entry.parts.join("").trim();
    }
  }
  return bookmarks;
}
function buildStyleIndex(locations, styles) {
  const index = new Map;
  const paragraphStyles = styles?.styles.filter((s) => s.type === "paragraph");
  const nameById = new Map(paragraphStyles?.map((s) => [s.styleId, s.name]) ?? []);
  const defaultId = paragraphStyles?.find((s) => s.default)?.styleId;
  const push = (key, entry) => {
    const normalized = key.trim().toLowerCase();
    let list = index.get(normalized);
    if (!list) {
      list = [];
      index.set(normalized, list);
    }
    list.push(entry);
  };
  for (const loc of locations) {
    const styleId = loc.paragraph.formatting?.styleId ?? defaultId;
    if (!styleId)
      continue;
    const text = contentVisibleText(loc.paragraph.content).trim();
    if (text.length === 0)
      continue;
    const entry = {
      order: loc.order,
      page: loc.page,
      text
    };
    push(styleId, entry);
    const name = nameById.get(styleId);
    if (name && name.toLowerCase() !== styleId.toLowerCase()) {
      push(name, entry);
    }
    const headingMatch = /^heading\s*([1-9])$/iu.exec(name ?? styleId);
    if (headingMatch?.[1]) {
      push(headingMatch[1], entry);
    }
  }
  return index;
}
function resolveStyleRef(parsed, loc, styleIndex) {
  if (!parsed.argument)
    return;
  const entries = styleIndex.get(parsed.argument.trim().toLowerCase());
  if (!entries || entries.length === 0)
    return;
  const searchFromBottom = hasSwitch(parsed, "l");
  const onSamePage = entries.filter((e) => e.page === loc.page);
  if (onSamePage.length > 0) {
    return (searchFromBottom ? onSamePage.at(-1) : onSamePage.at(0))?.text;
  }
  let preceding;
  for (const entry of entries) {
    if (entry.order <= loc.order) {
      preceding = entry;
    } else {
      break;
    }
  }
  return (preceding ?? entries.at(0))?.text;
}
function lookupDocProperty(name, { document, stats, clock }, parsed) {
  const props = document.package.properties;
  const lower = name.trim().toLowerCase();
  const dateFormat = parsed.switches.find((s) => s.switch === "@")?.value;
  const formatPropDate = (d) => {
    if (!d)
      return;
    const observed = { ...clock, instant: d };
    return dateFormat ? formatDate(observed, dateFormat) : localeDate(observed);
  };
  switch (lower) {
    case "title":
      return props?.title;
    case "subject":
      return props?.subject;
    case "author":
    case "creator":
      return props?.creator;
    case "keywords":
      return props?.keywords;
    case "comments":
    case "description":
      return props?.description;
    case "lastsavedby":
      return props?.lastModifiedBy;
    case "category":
      return props?.category;
    case "company":
      return props?.company;
    case "manager":
      return props?.manager;
    case "template":
      return props?.template;
    case "revisionnumber":
      return props?.revision !== undefined ? String(props.revision) : undefined;
    case "createtime":
      return formatPropDate(props?.created);
    case "lastsavedtime":
      return formatPropDate(props?.modified);
    case "pages":
      return String(stats.totalPages);
    case "words":
      return String(stats.wordCount);
    case "characters":
      return String(stats.charCount);
    case "characterswithspaces":
      return String(stats.charWithSpacesCount);
    case "paragraphs":
      return String(stats.paragraphCount);
    default: {
      if (props?.custom) {
        for (const [key, value] of Object.entries(props.custom)) {
          if (key.toLowerCase() === lower)
            return value;
        }
      }
      return;
    }
  }
}
function lookupDocVariable(name, document) {
  const vars = document.package.settings?.docVars;
  if (!vars)
    return;
  if (Object.hasOwn(vars, name))
    return vars[name];
  const lower = name.trim().toLowerCase();
  for (const [key, value] of Object.entries(vars)) {
    if (key.toLowerCase() === lower)
      return value;
  }
  return;
}
function hasSwitch(parsed, name) {
  const normalized = name.toLowerCase();
  if (parsed.switches.some((s) => s.switch.toLowerCase() === normalized)) {
    return true;
  }
  return new RegExp(`\\\\${normalized}\\b`, "iu").test(parsed.raw);
}
function expandComplexFieldInstruction(field, evaluate) {
  const stack = [];
  let out = "";
  let nested = false;
  const append = (text) => {
    const current = stack.at(-1);
    if (!current)
      out += text;
    else if (current.cached !== undefined)
      current.cached += text;
    else
      current.instruction += text;
  };
  for (const run of field.fieldCode) {
    for (const part of run.content) {
      if (part.type === "instrText" || part.type === "text") {
        append(part.text);
        continue;
      }
      if (part.type !== "fieldChar")
        continue;
      if (part.charType === "begin") {
        if (stack.length === MAX_NESTED_FIELD_DEPTH)
          return;
        nested = true;
        stack.push({
          instruction: "",
          cached: undefined,
          locked: part.fldLock === true
        });
      } else if (part.charType === "separate") {
        const current = stack.at(-1);
        if (!current || current.cached !== undefined)
          return;
        current.cached = "";
      } else {
        const current = stack.pop();
        if (!current)
          return;
        const useCache = current.locked || stack.some((parent) => parent.locked || parent.cached !== undefined);
        const result = useCache ? current.cached : evaluate(current.instruction) ?? current.cached;
        if (result === undefined)
          return;
        append(result);
      }
    }
  }
  if (stack.length > 0)
    return;
  return nested ? out : field.instruction;
}
function lookupBookmark(name, bookmarks) {
  if (!name)
    return;
  const exact = bookmarks.get(name);
  if (exact)
    return exact;
  const lower = name.toLowerCase();
  for (const [key, info] of bookmarks) {
    if (key.toLowerCase() === lower)
      return info;
  }
  return;
}
function evaluateInstructionForUpdate(rawInstruction, loc, language, env) {
  const trimmed = rawInstruction.trim();
  if (trimmed.length === 0)
    return;
  if (trimmed.startsWith("=")) {
    const tableCtx = loc.tableCell !== undefined ? {
      grid: env.tableGrids.get(loc.tableCell.table) ?? [],
      row: loc.tableCell.row,
      col: loc.tableCell.col
    } : undefined;
    return evaluateFormulaExpression(trimmed.slice(1), {
      bookmarkText: env.bookmarkTextMap,
      ...tableCtx !== undefined ? { table: tableCtx } : {}
    });
  }
  const compareMatch = /^COMPARE\s+(?<body>[\s\S]+)$/iu.exec(trimmed);
  if (compareMatch?.groups?.["body"] !== undefined) {
    return evaluateCompareField(compareMatch.groups["body"]);
  }
  const ifMatch = /^IF\s+(?<body>[\s\S]+)$/iu.exec(trimmed);
  if (ifMatch?.groups?.["body"] !== undefined) {
    return evaluateIfField(ifMatch.groups["body"]);
  }
  const parsed = parseFieldInstruction(trimmed);
  const textFormat = getFormatSwitch(parsed);
  switch (parsed.type) {
    case "PAGE":
      return computePageNumber(loc.page, parsed, loc.pageFormat);
    case "NUMPAGES":
      return computePageNumber(env.stats.totalPages, parsed);
    case "SECTIONPAGES": {
      const count = env.stats.sectionPageCounts.get(loc.sectionIndex);
      return count === undefined ? undefined : computePageNumber(count, parsed);
    }
    case "SECTION":
      return computePageNumber(loc.sectionIndex + 1, parsed);
    case "NUMWORDS":
      return computePageNumber(env.stats.wordCount, parsed);
    case "NUMCHARS":
      return computePageNumber(env.stats.charCount, parsed);
    case "DATE": {
      const fmt = parsed.switches.find((s) => s.switch === "@")?.value;
      return fmt ? formatDate(env.clock, fmt) : localeDate(env.clock);
    }
    case "TIME": {
      const fmt = parsed.switches.find((s) => s.switch === "@")?.value;
      return fmt ? formatDate(env.clock, fmt) : localeTime(env.clock);
    }
    case "CREATEDATE":
      return lookupDocProperty("CreateTime", env, parsed);
    case "SAVEDATE":
      return lookupDocProperty("LastSavedTime", env, parsed);
    case "PAGEREF": {
      const target = lookupBookmark(parsed.argument, env.bookmarks);
      if (!target)
        return;
      if (hasSwitch(parsed, "p")) {
        if (target.page === loc.page) {
          return formatRelativePosition({
            language,
            relation: target.startOrder <= loc.order ? "above" : "below"
          });
        }
        return formatRelativePosition({
          language,
          relation: "onPage",
          formattedPage: computePageNumber(target.page, parsed)
        });
      }
      return computePageNumber(target.page, parsed);
    }
    case "REF": {
      const target = lookupBookmark(parsed.argument, env.bookmarks);
      if (!target)
        return;
      let result;
      if (hasSwitch(parsed, "n") || hasSwitch(parsed, "r") || hasSwitch(parsed, "w")) {
        if (target.listNumber === undefined)
          return;
        result = target.listNumber;
      } else {
        result = target.text;
      }
      if (hasSwitch(parsed, "p")) {
        const rel = formatRelativePosition({
          language,
          relation: target.startOrder <= loc.order ? "above" : "below"
        });
        result = result.length > 0 ? `${result} ${rel}` : rel;
      }
      return applyTextFormatSwitch(result, textFormat);
    }
    case "SEQ": {
      const id = (parsed.argument ?? "").trim().toLowerCase();
      const resetVal = parsed.switches.find((s) => s.switch.toLowerCase() === "r")?.value;
      const repeat = hasSwitch(parsed, "c");
      const hidden = hasSwitch(parsed, "h");
      let value;
      if (resetVal !== undefined) {
        const parsedReset = Number.parseInt(resetVal, 10);
        value = Number.isNaN(parsedReset) ? 1 : parsedReset;
      } else if (repeat) {
        value = env.seqCounters.get(id) ?? 0;
      } else {
        value = (env.seqCounters.get(id) ?? 0) + 1;
      }
      env.seqCounters.set(id, value);
      if (hidden)
        return "";
      return computePageNumber(value, parsed);
    }
    case "STYLEREF": {
      const matched = resolveStyleRef(parsed, loc, env.styleIndex);
      return matched === undefined ? undefined : applyTextFormatSwitch(matched, textFormat);
    }
    case "DOCPROPERTY": {
      if (!parsed.argument)
        return;
      const value = lookupDocProperty(parsed.argument, env, parsed);
      return value === undefined ? undefined : applyTextFormatSwitch(value, textFormat);
    }
    case "DOCVARIABLE": {
      if (!parsed.argument)
        return;
      const value = lookupDocVariable(parsed.argument, env.document);
      return value === undefined ? undefined : applyTextFormatSwitch(value, textFormat);
    }
    case "TITLE":
    case "SUBJECT":
    case "AUTHOR":
    case "KEYWORDS":
    case "COMMENTS":
    case "REVNUM":
    case "TEMPLATE": {
      const propName = parsed.type === "REVNUM" ? "RevisionNumber" : parsed.type;
      const value = lookupDocProperty(propName, env, parsed);
      return value === undefined ? undefined : applyTextFormatSwitch(value, textFormat);
    }
    default:
      return;
  }
}
function updateFieldOps({
  document,
  lease,
  layout,
  getParagraphPmStart,
  clock,
  editingMode = "editing",
  author = "Author"
}) {
  if (isFieldUpdateBlocked(document)) {
    return [];
  }
  const tracked = isFieldUpdateTracked(document, editingMode);
  const dateIso = clock.instant.toISOString();
  const styles = document.package.styles;
  const latestTextByField = new WeakMap;
  const origByParaId = new Map;
  for (const { paragraph } of paragraphsThroughTextBoxes(document, OP_STORIES.MAIN)) {
    if (paragraph.paraId !== undefined) {
      origByParaId.set(paragraph.paraId, paragraph);
    }
  }
  let workingDocument = document;
  for (let pass = 0;pass < MAX_UPDATE_PASSES; pass += 1) {
    const { locations, tableGrids, stats } = collectParagraphLocations(workingDocument, layout, getParagraphPmStart);
    const bookmarks = collectBookmarks(locations);
    const bookmarkTextMap = new Map;
    for (const [name, info] of bookmarks) {
      bookmarkTextMap.set(name, info.text);
    }
    const styleIndex = buildStyleIndex(locations, styles);
    const seqCounters = new Map;
    const env = {
      document: workingDocument,
      stats,
      bookmarks,
      bookmarkTextMap,
      styleIndex,
      tableGrids,
      seqCounters,
      clock
    };
    const evaluateParagraphFields = (origItems, workItems, loc, removed) => {
      const out = workItems.map((item, idx) => {
        const origItem = origItems[idx];
        if (isField(item)) {
          if (removed || item.fldLock === true)
            return item;
          const language = resolveFieldLanguage(item, loc.paragraph, styles);
          const expandedInstruction = item.type === "complexField" ? expandComplexFieldInstruction(item, (nestedInstr) => evaluateInstructionForUpdate(nestedInstr, loc, language, env)) : item.instruction;
          if (expandedInstruction === undefined)
            return item;
          const computed = evaluateInstructionForUpdate(expandedInstruction, loc, language, env);
          if (computed === undefined)
            return item;
          const origField = origItem && isField(origItem) ? origItem : item;
          latestTextByField.set(origField, computed);
          if (displayTextOf(item) === computed)
            return item;
          return withDisplayText(item, computed);
        }
        const next = withInlineContentRewritten(item, (children) => {
          const origChildren = [];
          if (origItem) {
            withInlineContentRewritten(origItem, (oc) => {
              origChildren.push(...oc);
              return oc;
            });
          }
          return evaluateParagraphFields(origChildren.length === children.length ? origChildren : children, children, loc, removed || isRemoval(item));
        });
        return next;
      });
      return out.some((item, index) => item !== workItems[index]) ? out : workItems;
    };
    const updatedParagraphMap = new Map;
    for (const loc of locations) {
      const origPara = (loc.paragraph.paraId !== undefined ? origByParaId.get(loc.paragraph.paraId) : undefined) ?? loc.paragraph;
      const nextContent = evaluateParagraphFields(origPara.content, loc.paragraph.content, loc, false);
      if (nextContent !== loc.paragraph.content) {
        updatedParagraphMap.set(loc.paragraph, nextContent);
      }
    }
    if (updatedParagraphMap.size === 0)
      break;
    const cloneBlocks = (blocks) => blocks.map((block) => {
      if (block.type === "paragraph") {
        const next = updatedParagraphMap.get(block);
        return next ? cloneParagraphWithPropertySource(block, { content: next }) : block;
      }
      if (block.type === "table") {
        return {
          ...block,
          rows: block.rows.map((row) => ({
            ...row,
            cells: row.cells.map((cell) => ({
              ...cell,
              content: cloneBlocks(cell.content)
            }))
          }))
        };
      }
      if (block.type === "blockSdt") {
        return { ...block, content: cloneBlocks(block.content) };
      }
      if (block.type === "blockCustomXml") {
        return { ...block, content: cloneBlocks(block.content) };
      }
      return block;
    });
    const nextDoc = {
      ...document,
      package: {
        ...document.package,
        document: {
          ...document.package.document,
          content: cloneBlocks(workingDocument.package.document.content)
        }
      }
    };
    workingDocument = nextDoc;
  }
  const sourceIds = sourceRevisionIds(document);
  let from = 1;
  const allocation = { exhausted: false };
  const revision = (id) => ({
    id,
    author,
    date: dateIso
  });
  const rewriteContent = (content, inRemoval, inOwnInsertion) => {
    let changed = false;
    const out = [];
    for (const item of content) {
      if (isField(item)) {
        const nextText = inRemoval ? undefined : latestTextByField.get(item);
        if (nextText === undefined || item.fldLock === true || displayTextOf(item) === nextText) {
          out.push(item);
          continue;
        }
        changed = true;
        const updated = withDisplayText(item, nextText);
        if (tracked && !inOwnInsertion) {
          const [removed, added] = freshLeasedIds({
            lease,
            kind: ID_LEASE_KINDS.REVISION,
            count: 2,
            from,
            taken: (id) => sourceIds?.has(id) === true || packageHoldsRevisionId(document.package, id)
          });
          if (removed === undefined || added === undefined) {
            allocation.exhausted = true;
            return content;
          }
          from = added + 1;
          const del = {
            type: "deletion",
            info: revision(removed),
            content: [item]
          };
          const ins = {
            type: "insertion",
            info: revision(added),
            content: [updated]
          };
          out.push(del, ins);
        } else {
          out.push(updated);
        }
        continue;
      }
      const childInOwnInsertion = inOwnInsertion || item.type === "insertion" && item.info.author === author;
      const next = withInlineContentRewritten(item, (children) => rewriteContent(children, inRemoval || isRemoval(item), childInOwnInsertion));
      if (next !== item)
        changed = true;
      out.push(next);
    }
    return changed ? out : content;
  };
  const ops = [];
  for (const { paragraph } of paragraphsThroughTextBoxes(document, OP_STORIES.MAIN)) {
    const nextContent = rewriteContent(paragraph.content, false, false);
    if (allocation.exhausted)
      return;
    if (nextContent === paragraph.content)
      continue;
    if (paragraph.paraId === undefined) {
      panic("A canonical paragraph holding a field has no paraId.");
    }
    ops.push({
      type: DOCUMENT_OP_TYPES.REPLACE_INLINE,
      story: OP_STORIES.MAIN,
      blockId: paragraph.paraId,
      expected: paragraph.content,
      content: nextContent
    });
  }
  return ops;
}
export {
  isFieldUpdateBlocked,
  isFieldUpdateTracked,
  updateFieldOps
};
