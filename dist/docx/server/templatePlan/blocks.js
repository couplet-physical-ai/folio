// src/docx/server/templatePlan/blocks.ts
import { Result } from "better-result";
import { parseNumbering } from "../../numberingParser.js";
import { parseSectionProperties } from "../../sectionParser.js";
import { parseStylesPackage } from "../../styleParser.js";
import { fieldBookmarkOf, keepsShiftReturnSpacing } from "./builders.js";
import {
  defaultsBaseline,
  paragraphBaseline,
  readDirectEmphasis,
  withCharacterStyle,
  withOverride
} from "./emphasis.js";
import {
  createLabelCounter
} from "./labels.js";
import {
  guarded,
  loadPackage,
  readPartText,
  sha256Hex
} from "./package.js";
import {
  DELETED_PARAGRAPH_MARK,
  keptRevisionObstacles,
  resolveTrackedChanges,
  withDeletedMarksJoined
} from "./revisions.js";
import { sectionsWithOwnHeaders } from "./sourceHeaders.js";
import {
  createStoryState,
  endStory,
  readParagraph,
  toggleOf,
  walkBlocks
} from "./story.js";
import { TemplatePlanError } from "./types.js";
import {
  elementChildren,
  halfPointsOrNull,
  integerOrNull,
  isW,
  readRawPart,
  twipsOrNull,
  wAttr,
  wChild,
  wChildren,
  wChildVal
} from "./xml.js";
var BLOCK_HASH_LENGTH = 12;
var blockHash = (text, label) => sha256Hex(`${text}\x00${label ?? ""}`).slice(0, BLOCK_HASH_LENGTH);
var boldShare = (read, style, styles, defaults) => {
  const baseline = paragraphBaseline(style, defaults);
  let inBold = 0;
  let notBold = 0;
  for (const atom of read.atoms) {
    if (atom.kind !== "text") {
      continue;
    }
    const characters = atom.text.replace(/\s/gu, "").length;
    const effective = withOverride(withCharacterStyle(baseline, styles.get(wChildVal(atom.runProperties, "rStyle") ?? "")), readDirectEmphasis(atom.runProperties));
    if (effective.b) {
      inBold += characters;
    } else {
      notBold += characters;
    }
  }
  if (inBold === 0) {
    return null;
  }
  return notBold === 0 ? "all" : "some";
};
var NO_SPACING = { before: null, after: null, line: null };
var LINE_RULES = new Set(["auto", "exact", "atLeast"]);
var SINGLE_LINE = { line: 240, lineRule: "auto" };
var SPACING_SWITCHED_ON = new Set(["1", "true", "on"]);
var spacingSides = (spacing) => {
  const side = (name) => {
    if (SPACING_SWITCHED_ON.has(wAttr(spacing, `${name}Autospacing`) ?? "") || wAttr(spacing, `${name}Lines`) !== null) {
      return "unmeasured";
    }
    return twipsOrNull(wAttr(spacing, name));
  };
  const line = twipsOrNull(wAttr(spacing, "line"));
  const rule = wAttr(spacing, "lineRule") ?? "auto";
  return {
    before: side("before"),
    after: side("after"),
    line: line === null || line <= 0 || !LINE_RULES.has(rule) ? null : { line, lineRule: rule }
  };
};
var styleOutlineLevel = (style) => {
  const outline = style?.pPr?.outlineLevel;
  return outline?.kind === "heading" ? outline.level : null;
};
var styleNameOf = (style) => style?.name ?? null;
var sectionOf = (sectPr, index) => {
  const properties = parseSectionProperties(sectPr);
  return {
    index,
    start: properties.sectionStart ?? "nextPage",
    orientation: properties.orientation ?? "portrait",
    size: {
      width: properties.pageWidth ?? null,
      height: properties.pageHeight ?? null
    },
    margins: {
      top: properties.marginTop ?? null,
      right: properties.marginRight ?? null,
      bottom: properties.marginBottom ?? null,
      left: properties.marginLeft ?? null
    },
    columns: properties.columnCount ?? 1
  };
};
var NO_INDENT = { left: null, firstLine: null };
var levelKey = (abstractNumId, ilvl) => `${String(abstractNumId)}:${String(ilvl)}`;
var TAB_LEADERS = new Set([
  "dot",
  "hyphen",
  "underscore",
  "heavy",
  "middleDot"
]);
var isTabLeader = (value) => TAB_LEADERS.has(value);
var tabAlignmentOf = (value) => {
  switch (value) {
    case "left":
    case "start":
      return "left";
    case "right":
    case "end":
      return "right";
    case "center":
    case "decimal":
    case "bar":
    case "num":
      return value;
    default:
      return null;
  }
};
var tabStopsInEffect = (ofStyle, own) => {
  const byPosition = new Map;
  const set = (position, alignment, leader) => {
    const kind = tabAlignmentOf(alignment);
    byPosition.set(position, kind === null ? null : {
      position,
      alignment: kind,
      ...leader !== null && isTabLeader(leader) ? { leader } : {}
    });
  };
  for (const stop of ofStyle ?? []) {
    set(stop.position, stop.alignment, stop.leader ?? null);
  }
  for (const tab of wChildren(own, "tab")) {
    const position = twipsOrNull(wAttr(tab, "pos"));
    if (position !== null) {
      set(position, wAttr(tab, "val"), wAttr(tab, "leader"));
    }
  }
  return [...byPosition.values()].filter((stop) => stop !== null).toSorted((a, b) => a.position - b.position);
};
var statedIndent = (indent) => {
  const hanging = twipsOrNull(wAttr(indent, "hanging"));
  return {
    left: twipsOrNull(wAttr(indent, "left") ?? wAttr(indent, "start")),
    firstLine: hanging === null ? twipsOrNull(wAttr(indent, "firstLine")) : -hanging
  };
};
var statedLevelIndents = (numberingPath, numberingXml) => {
  const indents = new Map;
  const part = numberingPath === null || numberingXml === null ? null : readRawPart(numberingPath, numberingXml);
  const definitions = wChildren(part?.root, "abstractNum");
  const byStyleLink = new Map;
  for (const definition of definitions) {
    const name = wAttr(wChild(definition, "styleLink"), "val");
    if (name !== null) {
      byStyleLink.set(name, definition);
    }
  }
  for (const definition of definitions) {
    const abstractNumId = integerOrNull(wAttr(definition, "abstractNumId"));
    const link = wAttr(wChild(definition, "numStyleLink"), "val");
    const levelsFrom = wChildren(definition, "lvl").length === 0 && link !== null ? byStyleLink.get(link) ?? definition : definition;
    for (const level of wChildren(levelsFrom, "lvl")) {
      const ilvl = integerOrNull(wAttr(level, "ilvl"));
      if (abstractNumId !== null && ilvl !== null) {
        indents.set(levelKey(abstractNumId, ilvl), statedIndent(wChild(wChild(level, "pPr"), "ind")));
      }
    }
  }
  return indents;
};
var statedDefaultIndent = (stylesPath, stylesXml) => {
  const part = stylesPath === null || stylesXml === null ? null : readRawPart(stylesPath, stylesXml);
  const defaults = wChild(wChild(part?.root, "docDefaults"), "pPrDefault");
  return statedIndent(wChild(wChild(defaults, "pPr"), "ind"));
};
var modelIndent = (formatting) => {
  const first = formatting?.indentFirstLine;
  let firstLine = null;
  if (first !== undefined) {
    firstLine = formatting?.hangingIndent === true ? -Math.abs(first) : first;
  }
  return { left: formatting?.indentLeft ?? null, firstLine };
};
var indentInEffect = (...sources) => {
  const left = sources.find((source) => source.left !== null)?.left ?? null;
  const firstLine = sources.find((source) => source.firstLine !== null)?.firstLine ?? null;
  return left === null && firstLine === null ? null : { left: left ?? 0, firstLine: firstLine ?? 0 };
};
var statedAlignments = (stylesPath, stylesXml) => {
  const alignments = new Map;
  const part = stylesPath === null || stylesXml === null ? null : readRawPart(stylesPath, stylesXml);
  for (const style of wChildren(part?.root, "style")) {
    const styleId = wAttr(style, "styleId");
    const alignment = wChildVal(wChild(style, "pPr"), "jc");
    if (styleId !== null && alignment !== null) {
      alignments.set(styleId, alignment);
    }
  }
  return alignments;
};
var styleAlignment = (styleId, styles, stated) => {
  const seen = new Set;
  let cursor = styleId ?? undefined;
  while (cursor !== undefined && !seen.has(cursor)) {
    seen.add(cursor);
    const alignment = stated.get(cursor);
    if (alignment !== undefined) {
      return alignment;
    }
    cursor = styles.get(cursor)?.basedOn;
  }
  return null;
};
var statedSpacings = (stylesPath, stylesXml) => {
  const styles = new Map;
  const part = stylesPath === null || stylesXml === null ? null : readRawPart(stylesPath, stylesXml);
  for (const style of wChildren(part?.root, "style")) {
    const styleId = wAttr(style, "styleId");
    const sides = spacingSides(wChild(wChild(style, "pPr"), "spacing"));
    if (styleId !== null && (sides.before !== null || sides.after !== null || sides.line !== null)) {
      styles.set(styleId, sides);
    }
  }
  const defaults = wChild(wChild(part?.root, "docDefaults"), "pPrDefault");
  return {
    styles,
    defaults: spacingSides(wChild(wChild(defaults, "pPr"), "spacing"))
  };
};
var spacingInEffect = (own, styleId, styles, stated, defaults) => {
  const levels = [own];
  const seen = new Set;
  let cursor = styleId ?? undefined;
  while (cursor !== undefined && !seen.has(cursor)) {
    seen.add(cursor);
    const sides = stated.get(cursor);
    if (sides !== undefined) {
      levels.push(sides);
    }
    cursor = styles.get(cursor)?.basedOn;
  }
  levels.push(defaults);
  const side = (name) => levels.find((level) => level[name] !== null)?.[name] ?? 0;
  const before = side("before");
  const after = side("after");
  const line = levels.find((level) => level.line !== null)?.line ?? SINGLE_LINE;
  return {
    ...typeof before === "number" ? { before } : {},
    ...typeof after === "number" ? { after } : {},
    line: line.line,
    lineRule: line.lineRule
  };
};
var statedLook = (paragraph, run) => ({
  bold: toggleOf(wChild(run, "b")),
  size: halfPointsOrNull(wChildVal(run, "sz")),
  keepNext: toggleOf(wChild(paragraph, "keepNext")),
  pageBreakBefore: toggleOf(wChild(paragraph, "pageBreakBefore")),
  indentLeft: twipsOrNull(wAttr(wChild(paragraph, "ind"), "left") ?? wAttr(wChild(paragraph, "ind"), "start"))
});
var statedLooks = (stylesPath, stylesXml) => {
  const styles = new Map;
  const part = stylesPath === null || stylesXml === null ? null : readRawPart(stylesPath, stylesXml);
  for (const style of wChildren(part?.root, "style")) {
    const styleId = wAttr(style, "styleId");
    if (styleId !== null) {
      styles.set(styleId, statedLook(wChild(style, "pPr"), wChild(style, "rPr")));
    }
  }
  const defaults = wChild(part?.root, "docDefaults");
  return {
    styles,
    defaults: statedLook(wChild(wChild(defaults, "pPrDefault"), "pPr"), wChild(wChild(defaults, "rPrDefault"), "rPr"))
  };
};
var styleLook = (styleId, styles, { styles: stated, defaults }) => {
  const look = {
    bold: null,
    size: null,
    keepNext: null,
    pageBreakBefore: null,
    indentLeft: null
  };
  const seen = new Set;
  let cursor = styleId ?? undefined;
  while (cursor !== undefined && !seen.has(cursor)) {
    seen.add(cursor);
    const own = stated.get(cursor);
    look.bold ??= own?.bold ?? null;
    look.size ??= own?.size ?? null;
    look.keepNext ??= own?.keepNext ?? null;
    look.pageBreakBefore ??= own?.pageBreakBefore ?? null;
    look.indentLeft ??= own?.indentLeft ?? null;
    cursor = styles.get(cursor)?.basedOn;
  }
  return {
    bold: look.bold ?? defaults.bold ?? false,
    size: look.size ?? defaults.size,
    keepNext: look.keepNext ?? defaults.keepNext ?? false,
    pageBreakBefore: look.pageBreakBefore ?? defaults.pageBreakBefore ?? false,
    indentLeft: look.indentLeft ?? defaults.indentLeft
  };
};
var storySections = ({
  sections,
  hasBodySection
}) => {
  const stated = sections.map(sectionOf);
  return hasBodySection ? stated : [
    ...stated,
    {
      index: stated.length,
      start: "nextPage",
      orientation: "portrait",
      size: { width: null, height: null },
      margins: { top: null, right: null, bottom: null, left: null },
      columns: 1
    }
  ];
};
var sectionsMarked = (sections, own) => {
  for (const section of sections) {
    if (own.has(section.index)) {
      section.ownHeaders = true;
    }
  }
  return sections;
};
var pageBreaksOf = ({ atoms }) => atoms.filter(({ kind, element }) => kind === "pageBreak" && wAttr(element, "type") === "page").length;
var selfNumbersOf = ({ atoms }) => {
  const offsets = [];
  let at = 0;
  for (const { kind, text } of atoms) {
    if (kind === "selfNumber") {
      offsets.push(at);
    }
    at += text.length;
  }
  return offsets;
};
var bookmarkEncloses = (read, name, lead = "") => {
  const start = read?.bookmarks.find((bookmark) => bookmark.name === name);
  const end = start === undefined ? undefined : read?.bookmarkEnds.find(({ id }) => id === start.id);
  if (read === null || start === undefined || end === undefined) {
    return false;
  }
  const own = read.atoms.findLastIndex(({ revision }) => revision?.deleted === DELETED_PARAGRAPH_MARK) + 1;
  const marked = read.atoms.at(-1)?.revision?.mark === true ? 1 : 0;
  if (end.atomIndex !== read.atoms.length - marked) {
    return false;
  }
  if (lead === "") {
    return start.atomIndex === own;
  }
  const skipped = read.atoms.slice(own, start.atomIndex);
  if (start.atomIndex >= own && skipped.every(({ kind }) => kind !== "selfNumber") && skipped.map(({ text }) => text).join("") === lead) {
    return true;
  }
  return start.atomIndex === own && read.atoms.slice(0, own).map(({ text }) => text).join("").startsWith(lead);
};
var crossReferencesOf = (read, state) => {
  const spans = new Map;
  let at = 0;
  for (const { text, fields } of read.atoms) {
    const start = at;
    at += text.length;
    for (const [depth, index] of fields.entries()) {
      const outermost = fields.slice(0, depth).every((outer) => state.fields[outer]?.kind === "TOC");
      const span = spans.get(index);
      if (span === undefined) {
        spans.set(index, { start, end: at, outermost });
      } else {
        span.end = at;
        span.outermost &&= outermost;
      }
    }
  }
  const found = [];
  for (const [index, { start, end, outermost }] of spans) {
    const field = state.fields[index];
    const bookmark = field === undefined ? null : fieldBookmarkOf(field.instruction);
    if (field === undefined || bookmark === null || field.kind !== "REF" && field.kind !== "PAGEREF" || !field.closed || field.nestedInCode || !outermost || start === end || field.paragraphOrdinal !== read.ordinal || field.endParagraphOrdinal !== read.ordinal) {
      continue;
    }
    found.push({ start, end, instruction: field.instruction, bookmark });
  }
  return found;
};
var bookmarkTargetsOf = (story) => {
  const targets = new Map;
  const { order } = story;
  for (const [position, { block, read }] of order.entries()) {
    for (const start of read?.bookmarks ?? []) {
      if (targets.has(start.name)) {
        continue;
      }
      const end = read?.bookmarkEnds.find(({ id }) => id === start.id);
      if (end !== undefined) {
        targets.set(start.name, end.atomIndex < start.atomIndex ? null : { blockId: block.id, whole: bookmarkEncloses(read, start.name) });
        continue;
      }
      const later = order.slice(position + 1).findIndex(({ read: next }) => next?.bookmarkEnds.some(({ id }) => id === start.id));
      if (later === -1) {
        targets.set(start.name, null);
        continue;
      }
      const behindMark = later === 0 && order[position + 1]?.read?.bookmarkEnds.some(({ id, atomIndex }) => id === start.id && atomIndex === 0) === true;
      targets.set(start.name, {
        blockId: block.id,
        whole: behindMark && start.atomIndex === 0
      });
    }
  }
  return targets;
};
var revisionsOf = ({ atoms }) => {
  const found = [];
  let at = 0;
  for (const { text, revision } of atoms) {
    const start = at;
    at += text.length;
    if (revision === undefined) {
      continue;
    }
    const kind = revision.kind === "ins" ? "insertion" : "deletion";
    const paragraphMark = revision.mark === true || revision.deleted === DELETED_PARAGRAPH_MARK;
    const last = found.at(-1);
    if (last !== undefined && !paragraphMark && last.paragraphMark === undefined && last.kind === kind && last.end === start && last.author === revision.author && last.date === revision.date) {
      last.end = at;
      continue;
    }
    found.push({
      kind,
      start,
      end: at,
      author: revision.author,
      date: revision.date,
      ...paragraphMark ? { paragraphMark: true } : {}
    });
  }
  return found;
};
var isMarkOnlyAtom = (atom) => atom.kind === "text" && atom.text === "" && (atom.revision === undefined || atom.revision.mark === true);
var analyzeStory = ({
  container,
  resources,
  counter = createLabelCounter(resources),
  keepsRevisions = false
}) => {
  const state = createStoryState({ keepsRevisions });
  const story = {
    topLevel: [],
    order: [],
    byId: new Map,
    paragraphs: [],
    state,
    sections: [],
    hasBodySection: false,
    unreadBlocks: [],
    warnings: []
  };
  const tables = [];
  let index = 0;
  let sectionIndex = 0;
  const unread = new Map;
  const fieldsToBookmarks = new Map;
  const register = (analyzed) => {
    story.order.push(analyzed);
    story.byId.set(analyzed.block.id, analyzed);
    const parent = tables.at(-1);
    if (parent === undefined) {
      story.topLevel.push(analyzed);
      return;
    }
    parent.cells.at(-1)?.blockIds.push(analyzed.block.id);
    for (const open of tables) {
      open.nested.push(analyzed.block);
    }
  };
  const noteCellText = (text) => {
    tables.at(-1)?.cellTexts.at(-1)?.push(text);
  };
  let lastRead = null;
  walkBlocks(container, {
    bookmarkEnd: (element) => {
      const read = lastRead;
      if (read !== null) {
        read.bookmarkEnds.push({
          id: wAttr(element, "id") ?? "",
          atomIndex: read.atoms.length
        });
      }
    },
    paragraph: (element) => {
      const read = readParagraph(element, state);
      lastRead = read;
      const styleId = read.styleId;
      const style = resources.styles.get(styleId ?? resources.defaultStyleId ?? "");
      const label = counter.next({
        styleId,
        numPr: read.numPr,
        language: read.language,
        holdsOnlySectionMark: read.hasSectionBreak && read.inlineObjects === 0 && read.bookmarks.length === 0 && read.bookmarkEnds.length === 0 && read.atoms.every(isMarkOnlyAtom)
      });
      const id = `p${index}`;
      const block = {
        id,
        index,
        kind: "paragraph",
        text: read.text,
        label: label.label,
        numbering: label.numbering,
        styleId,
        styleName: styleNameOf(style),
        outlineLevel: read.outlineLevel ?? styleOutlineLevel(style),
        sectionIndex,
        hash: blockHash(read.text, label.label),
        ...read.paraId === null ? {} : { paraId: read.paraId },
        inlineObjects: read.inlineObjects
      };
      if (read.pageShapes > 0) {
        block.pageShapes = read.pageShapes;
      }
      const pageBreaks = pageBreaksOf(read);
      if (pageBreaks > 0) {
        block.pageBreaks = pageBreaks;
      }
      const selfNumbers = selfNumbersOf(read);
      if (selfNumbers.length > 0) {
        block.selfNumbers = selfNumbers;
      }
      const revisions = revisionsOf(read);
      if (revisions.length > 0) {
        block.revisions = revisions;
      }
      const references = crossReferencesOf(read, state);
      if (references.length > 0) {
        fieldsToBookmarks.set(block, references);
      }
      if (read.pageBreakBefore ?? style?.pPr?.pageBreakBefore === true) {
        block.pageBreakBefore = true;
      }
      if (read.hasSectionBreak) {
        block.endsSection = true;
      }
      if (toggleOf(wChild(wChild(wChild(read.element, "pPr"), "rPr"), "specVanish")) === true) {
        block.runsIn = true;
      }
      const alignment = read.alignment ?? (resources.alignments === undefined ? null : styleAlignment(styleId ?? resources.defaultStyleId, resources.styles, resources.alignments));
      if (alignment !== null) {
        block.alignment = alignment;
      }
      const bold = resources.defaultEmphasis === undefined ? null : boldShare(read, style, resources.styles, resources.defaultEmphasis);
      if (bold !== null) {
        block.bold = bold;
      }
      const { before, after } = read.spacing;
      if (before !== null || after !== null) {
        block.spacing = {
          ...before === null ? {} : { before },
          ...after === null ? {} : { after }
        };
      }
      const inEffect = resources.spacings === undefined ? undefined : spacingInEffect(spacingSides(wChild(wChild(read.element, "pPr"), "spacing")), styleId ?? resources.defaultStyleId, resources.styles, resources.spacings, resources.defaultSpacing ?? NO_SPACING);
      if (inEffect !== undefined) {
        block.spacingInEffect = inEffect;
      }
      const ofLevel = (label.numbering === null ? undefined : resources.levelIndents?.get(levelKey(label.numbering.abstractNumId, label.numbering.ilvl))) ?? NO_INDENT;
      const ofStyle = modelIndent(style?.pPr);
      const ofDefaults = resources.defaultIndent ?? NO_INDENT;
      const indent = read.numPr === undefined ? indentInEffect(read.indent, ofStyle, ofLevel, ofDefaults) : indentInEffect(read.indent, ofLevel, ofStyle, ofDefaults);
      if (indent !== null && !read.indentInCharacters) {
        block.indent = indent;
      }
      const tabStops = tabStopsInEffect(style?.pPr?.tabs, wChild(wChild(read.element, "pPr"), "tabs"));
      if (tabStops.length > 0) {
        block.tabStops = tabStops;
      }
      index += 1;
      const parent = tables.at(-1);
      const analyzed = {
        block,
        element,
        read,
        label,
        parentId: parent?.analyzed.block.id ?? null,
        topLevelId: tables.at(0)?.analyzed.block.id ?? id
      };
      register(analyzed);
      story.paragraphs[read.ordinal] = analyzed;
      noteCellText(read.text);
      if (read.hasSectionBreak) {
        const sectPr = wChild(wChild(element, "pPr"), "sectPr");
        if (sectPr !== null) {
          story.sections.push(sectPr);
        }
        sectionIndex += 1;
      }
    },
    tableStart: (element) => {
      const id = `t${index}`;
      const properties = wChild(element, "tblPr");
      const styleId = wAttr(wChild(properties, "tblStyle"), "val");
      const block = {
        id,
        index,
        kind: "table",
        text: "",
        label: null,
        numbering: null,
        styleId,
        styleName: styleNameOf(resources.styles.get(styleId ?? "")),
        outlineLevel: null,
        sectionIndex,
        hash: "",
        inlineObjects: 0,
        cells: [],
        nested: []
      };
      index += 1;
      const parent = tables.at(-1);
      const analyzed = {
        block,
        element,
        read: null,
        label: null,
        parentId: parent?.analyzed.block.id ?? null,
        topLevelId: tables.at(0)?.analyzed.block.id ?? id
      };
      register(analyzed);
      tables.push({ analyzed, cells: [], nested: [], cellTexts: [] });
    },
    cellStart: (row, col) => {
      const open = tables.at(-1);
      if (open === undefined) {
        return;
      }
      open.cells.push({ row, col, blockIds: [] });
      open.cellTexts.push([]);
    },
    tableEnd: () => {
      const open = tables.pop();
      if (open === undefined) {
        return;
      }
      const rows = new Map;
      open.cells.forEach(({ row }, cellIndex) => {
        const texts = rows.get(row) ?? [];
        texts.push((open.cellTexts[cellIndex] ?? []).join(`
`));
        rows.set(row, texts);
      });
      const { block } = open.analyzed;
      block.text = [...rows.values()].map((cells) => cells.join("\t")).join(`
`);
      block.cells = open.cells;
      block.nested = open.nested;
      let inlineObjects = 0;
      for (const nested of open.nested) {
        if (nested.kind === "paragraph") {
          inlineObjects += nested.inlineObjects;
        }
      }
      block.inlineObjects = inlineObjects;
      block.hash = blockHash(block.text, null);
      noteCellText(block.text);
    },
    unread: (element) => {
      const name = element.name ?? "";
      unread.set(name, (unread.get(name) ?? 0) + 1);
    },
    tracked: () => {
      state.trackedChanges += 1;
    }
  });
  if (fieldsToBookmarks.size > 0) {
    const targets = bookmarkTargetsOf(story);
    for (const [block, references] of fieldsToBookmarks) {
      block.crossReferences = references.map(({ start, end, instruction, bookmark }) => {
        const target = targets.get(bookmark) ?? null;
        return {
          start,
          end,
          instruction,
          bookmark,
          targetBlockId: target?.blockId ?? null,
          targetWhole: target?.whole ?? false
        };
      });
    }
  }
  const bodySection = wChild(container, "sectPr");
  if (bodySection !== null) {
    story.sections.push(bodySection);
    story.hasBodySection = true;
  }
  for (const [name, count] of unread) {
    story.unreadBlocks.push(name);
    story.warnings.push(`${count} block-level ${name} element(s) are not read as blocks.`);
  }
  if (state.open.length > 0 || state.strayFieldEnds > 0) {
    story.warnings.push("The story holds complex field marks that do not pair up; text after an unclosed field reads as field code.");
  }
  return story;
};
var NOTE_ELEMENT = { footnotes: "footnote", endnotes: "endnote" };
var analyzeNotes = (kind, path, xml, keepsRevisions = false) => {
  const notes = {
    kind,
    path,
    part: null,
    notes: [],
    byId: new Map,
    usedIds: [],
    state: createStoryState({ keepsRevisions })
  };
  if (path === null || xml === null) {
    return notes;
  }
  const part = readRawPart(path, xml);
  if (part === null) {
    throw new TemplatePlanError({
      message: `The notes part ${path} could not be read.`,
      code: "xml-unreadable",
      part: path
    });
  }
  notes.part = part;
  for (const element of elementChildren(part.root)) {
    const id = wAttr(element, "id");
    if (id === null) {
      continue;
    }
    const numericId = Number.parseInt(id, 10);
    if (Number.isInteger(numericId)) {
      notes.usedIds.push(numericId);
    }
    const type = wAttr(element, "type");
    if (!isW(element, NOTE_ELEMENT[kind]) || type !== null && type !== "normal") {
      continue;
    }
    const paragraphs = [];
    let hasOtherBlocks = false;
    walkBlocks(element, {
      paragraph: (paragraph) => {
        paragraphs.push(readParagraph(paragraph, notes.state));
      },
      tableStart: () => {
        hasOtherBlocks = true;
      },
      cellStart: () => {},
      tableEnd: () => {},
      unread: () => {
        hasOtherBlocks = true;
      },
      tracked: () => {
        notes.state.trackedChanges += 1;
      }
    });
    endStory(notes.state);
    const note = {
      id,
      element,
      text: paragraphs.map(({ text }) => text).join(`
`),
      paragraphs,
      hasOtherBlocks
    };
    notes.notes.push(note);
    notes.byId.set(id, note);
  }
  return notes;
};
var noteList = ({ notes }) => notes.map(({ id, text }) => ({ id, text }));
var countComments = (xml) => {
  if (xml === null) {
    return 0;
  }
  const part = readRawPart("comments", xml);
  return part === null ? 0 : elementChildren(part.root).filter(({ name }) => (name ?? "").endsWith("comment")).length;
};
var analyzeDocument = async (bytes, { keepsRevisions = false } = {}) => {
  const loaded = await loadPackage(bytes);
  if (Result.isError(loaded)) {
    return loaded;
  }
  const pkg = loaded.value;
  const document = readRawPart(pkg.documentPath, pkg.documentXml);
  const body = document === null ? null : wChild(document.root, "body");
  if (document === null || body === null) {
    return Result.err(new TemplatePlanError({
      message: "The main document part has no readable body.",
      code: "xml-unreadable",
      part: pkg.documentPath
    }));
  }
  for (const kind of [
    "styles",
    "numbering",
    "footnotes",
    "endnotes"
  ]) {
    const missing = pkg.missingPartPath(kind);
    if (missing !== null) {
      return Result.err(new TemplatePlanError({
        message: `The main document names the part ${missing}, which the package does not hold.`,
        code: "part-missing",
        part: missing
      }));
    }
  }
  const stylesPath = pkg.partPath("styles");
  const numberingPath = pkg.partPath("numbering");
  const footnotesPath = pkg.partPath("footnotes");
  const endnotesPath = pkg.partPath("endnotes");
  const texts = [];
  for (const path of [
    stylesPath,
    numberingPath,
    footnotesPath,
    endnotesPath,
    pkg.partPath("comments"),
    pkg.partPath("settings")
  ]) {
    const text = await readPartText(pkg, path);
    if (Result.isError(text)) {
      return text;
    }
    texts.push(text.value);
  }
  const [
    stylesXml = null,
    numberingXml = null,
    footnotesXml = null,
    endnotesXml = null,
    commentsXml = null,
    settingsXml = null
  ] = texts;
  const read = Result.try({
    try: () => {
      const stylesPackage = stylesXml === null ? null : parseStylesPackage(stylesXml, null);
      const styles = stylesPackage?.styles ?? new Map;
      const defaultEmphasis = defaultsBaseline(stylesPackage?.styleDefinitions.docDefaults?.rPr);
      const defaultStyleId = [...styles.values()].find((style) => style.type === "paragraph" && style.default === true)?.styleId ?? null;
      const numbering = numberingXml === null ? null : parseNumbering(numberingXml);
      const spacings = statedSpacings(stylesPath, stylesXml);
      const story = analyzeStory({
        container: body,
        resources: {
          styles,
          defaultStyleId,
          defaultLanguage: stylesPackage?.styleDefinitions.docDefaults?.rPr?.language?.val ?? null,
          numbering,
          alignments: statedAlignments(stylesPath, stylesXml),
          levelIndents: statedLevelIndents(numberingPath, numberingXml),
          defaultIndent: statedDefaultIndent(stylesPath, stylesXml),
          spacings: spacings.styles,
          defaultSpacing: spacings.defaults,
          defaultEmphasis
        },
        keepsRevisions
      });
      const footnotes = analyzeNotes("footnotes", footnotesPath, footnotesXml, keepsRevisions);
      const endnotes = analyzeNotes("endnotes", endnotesPath, endnotesXml, keepsRevisions);
      return {
        styles,
        defaultEmphasis,
        defaultStyleId,
        numbering,
        story,
        footnotes,
        endnotes
      };
    },
    catch: (cause) => cause instanceof TemplatePlanError ? cause : new TemplatePlanError({
      message: "The DOCX parts could not be analysed.",
      code: "xml-unreadable",
      cause
    })
  });
  if (Result.isError(read)) {
    return read;
  }
  const {
    styles,
    defaultEmphasis,
    defaultStyleId,
    numbering,
    story,
    footnotes,
    endnotes
  } = read.value;
  const warnings = [...story.warnings];
  const formattingRevisions = story.state.formattingRevisions + footnotes.state.formattingRevisions + endnotes.state.formattingRevisions;
  if (formattingRevisions > 0) {
    warnings.push(`${formattingRevisions} tracked formatting change(s) are not counted as tracked changes.`);
  }
  const ownHeaders = await sectionsWithOwnHeaders({ pkg }, body);
  if (Result.isError(ownHeaders)) {
    return ownHeaders;
  }
  const manifest = {
    sha256: pkg.sha256,
    blocks: story.topLevel.map(({ block }) => block),
    sections: sectionsMarked(storySections(story), ownHeaders.value),
    compat: {
      doNotExpandShiftReturn: settingsXml !== null && keepsShiftReturnSpacing(settingsXml)
    },
    footnotes: noteList(footnotes),
    endnotes: noteList(endnotes),
    comments: countComments(commentsXml),
    trackedChanges: story.state.trackedChanges + footnotes.state.trackedChanges + endnotes.state.trackedChanges,
    warnings
  };
  return Result.ok({
    pkg,
    document,
    body,
    story,
    styles,
    defaultEmphasis,
    stylesPath,
    stylesXml,
    defaultStyleId,
    numbering,
    numberingPath,
    numberingXml,
    footnotes,
    endnotes,
    manifest
  });
};
var viewOf = (plan) => {
  const view = typeof plan === "object" && plan !== null && "trackedChanges" in plan ? plan.trackedChanges : undefined;
  return view === "accept" || view === "reject" || view === "keep" ? view : undefined;
};
var analyzeKeptForm = async (bytes) => {
  const joined = await withDeletedMarksJoined(bytes);
  if (Result.isError(joined)) {
    return joined;
  }
  const analyzed = await analyzeDocument(joined.value, {
    keepsRevisions: true
  });
  if (Result.isError(analyzed)) {
    return analyzed;
  }
  return Result.ok({
    ...analyzed.value,
    manifest: { ...analyzed.value.manifest, sha256: sha256Hex(bytes) }
  });
};
var analyzeKeeping = async (bytes) => {
  const obstacles = await keptRevisionObstacles(bytes);
  if (Result.isError(obstacles)) {
    return obstacles;
  }
  const analyzed = await analyzeKeptForm(bytes);
  if (Result.isError(analyzed)) {
    return analyzed;
  }
  const { story, footnotes, endnotes, manifest } = analyzed.value;
  const untagged = story.state.untaggedRevisions + footnotes.state.untaggedRevisions + endnotes.state.untaggedRevisions;
  const { tableCells, moves } = obstacles.value.obstacles;
  const found = [
    [tableCells, "table cell change(s)"],
    [moves, "move(s)"],
    [
      untagged,
      "change(s) inside another change, a drawing or an equation, or deleted paragraph mark(s) with no paragraph to join"
    ]
  ].flatMap(([count, what]) => typeof count === "number" && count > 0 ? [`${String(count)} ${what}`] : []);
  if (found.length > 0) {
    return Result.err(new TemplatePlanError({
      code: "tracked-changes",
      message: `The tracked changes of the source cannot be kept: ${found.join(", ")}. Format one view of it instead.`
    }));
  }
  return Result.ok({
    ...analyzed.value,
    manifest: { ...manifest, trackedChangesKept: obstacles.value.tracked }
  });
};
var analyzeSource = async (bytes, view) => {
  if (view === "keep") {
    return await analyzeKeeping(bytes);
  }
  if (view === undefined) {
    const analyzed = await analyzeDocument(bytes);
    if (Result.isError(analyzed) || analyzed.value.manifest.trackedChanges === 0) {
      return analyzed;
    }
    const tracked = await resolveTrackedChanges(bytes, "accept");
    return Result.isError(tracked) ? analyzed : Result.ok({
      ...analyzed.value,
      manifest: {
        ...analyzed.value.manifest,
        revisions: tracked.value.resolved
      }
    });
  }
  const resolved = await resolveTrackedChanges(bytes, view);
  if (Result.isError(resolved)) {
    return resolved;
  }
  const analyzed = await analyzeDocument(resolved.value.docx);
  if (Result.isError(analyzed)) {
    return analyzed;
  }
  return Result.ok({
    ...analyzed.value,
    manifest: {
      ...analyzed.value.manifest,
      sha256: sha256Hex(bytes),
      trackedChangesResolved: { view, ...resolved.value.resolved }
    }
  });
};
var analyzeDocxBlocks = async (docx, options = {}) => await guarded(async () => (await analyzeSource(docx, options.trackedChanges)).map(({ manifest }) => manifest));
export {
  analyzeDocument,
  analyzeDocxBlocks,
  analyzeKeptForm,
  analyzeSource,
  analyzeStory,
  blockHash,
  bookmarkEncloses,
  bookmarkTargetsOf,
  statedAlignments,
  statedLooks,
  statedSpacings,
  storySections,
  styleAlignment,
  styleLook,
  styleOutlineLevel,
  tabStopsInEffect,
  viewOf
};
