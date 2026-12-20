// src/docx/server/templatePlan/inspect.ts
import { Result } from "better-result";
import { RELATIONSHIP_TYPES } from "../../relsParser.js";
import { parseSectionProperties } from "../../sectionParser.js";
import {
  analyzeDocument,
  statedAlignments,
  statedLooks,
  storySections,
  styleAlignment,
  styleLook,
  styleOutlineLevel
} from "./blocks.js";
import { findInvisibleEffects } from "./effects.js";
import { styleNumbering } from "./labels.js";
import { guarded, readPartText } from "./package.js";
import {
  createStoryState,
  endStory,
  readParagraph,
  walkBlocks
} from "./story.js";
import {
  TemplatePlanError
} from "./types.js";
import {
  integerOrNull,
  isW,
  readRawPart,
  twipsOrNull,
  walkElements,
  wAttr,
  wChild,
  wChildren
} from "./xml.js";
var DEFAULT_LEVEL_START = 1;
var statedIndents = ({
  numberingPath,
  numberingXml
}) => {
  const indents = new Map;
  const part = numberingPath === null || numberingXml === null ? null : readRawPart(numberingPath, numberingXml);
  for (const definition of wChildren(part?.root, "abstractNum")) {
    for (const level of wChildren(definition, "lvl")) {
      const indent = wChild(wChild(level, "pPr"), "ind");
      const stated = (name) => twipsOrNull(wAttr(indent, name));
      indents.set(`${String(integerOrNull(wAttr(definition, "abstractNumId")))}:${String(integerOrNull(wAttr(level, "ilvl")))}`, {
        left: stated("left") ?? stated("start"),
        hanging: stated("hanging"),
        firstLine: stated("firstLine")
      });
    }
  }
  return indents;
};
var NO_INDENT = {
  left: null,
  hanging: null,
  firstLine: null
};
var inspectStyles = (analyzed) => {
  const { styles, numbering } = analyzed;
  const stated = statedAlignments(analyzed.stylesPath, analyzed.stylesXml);
  const looks = statedLooks(analyzed.stylesPath, analyzed.stylesXml);
  return [...styles.values()].map((style) => {
    const bound = styleNumbering(style.styleId, styles, numbering);
    const { bold, size, keepNext, pageBreakBefore, indentLeft } = styleLook(style.styleId, styles, looks);
    return {
      styleId: style.styleId,
      name: style.name ?? null,
      type: style.type,
      basedOn: style.basedOn ?? null,
      numPr: bound?.kind === "reference" ? { numId: bound.numId, ilvl: bound.ilvl ?? 0 } : null,
      outlineLvl: styleOutlineLevel(style),
      alignment: styleAlignment(style.styleId, styles, stated),
      bold,
      size,
      keepNext,
      pageBreakBefore,
      indentLeft,
      isDefault: style.default === true
    };
  });
};
var inspectNumbering = (analyzed) => {
  const { numbering } = analyzed;
  const indents = statedIndents(analyzed);
  return {
    abstractNums: (numbering?.definitions.abstractNums ?? []).map(({ abstractNumId, levels }) => ({
      abstractNumId,
      levels: levels.map((level) => ({
        ilvl: level.ilvl,
        numFmt: level.numFmt,
        lvlText: level.lvlText,
        start: level.start ?? DEFAULT_LEVEL_START,
        suff: level.suffix ?? "tab",
        pStyle: level.pStyle ?? null,
        indent: indents.get(`${String(abstractNumId)}:${String(level.ilvl)}`) ?? NO_INDENT
      }))
    })),
    nums: (numbering?.definitions.nums ?? []).map(({ numId, abstractNumId, levelOverrides }) => ({
      numId,
      abstractNumId,
      overrides: (levelOverrides ?? []).map(({ ilvl, startOverride }) => ({
        ilvl,
        startOverride: startOverride ?? null
      }))
    }))
  };
};
var inspectSections = ({
  story,
  pkg
}) => {
  const partOf = (rId) => {
    const relationship = pkg.documentRelationships.get(rId);
    return relationship === undefined ? null : pkg.resolveDocumentTarget(relationship.target);
  };
  return storySections(story).map((section) => {
    const properties = parseSectionProperties(story.sections[section.index] ?? null);
    return Object.assign(section, {
      headers: (properties.headerReferences ?? []).map(({ type, rId }) => ({
        type,
        part: partOf(rId)
      })),
      footers: (properties.footerReferences ?? []).map(({ type, rId }) => ({
        type,
        part: partOf(rId)
      }))
    });
  });
};
var fieldOf = (part, { instruction, kind, result }) => ({
  part,
  instruction: instruction.trim(),
  kind,
  result
});
var partFields = (part) => {
  const state = createStoryState();
  const readUnder = (container) => {
    walkBlocks(container, {
      paragraph: (paragraph) => {
        readParagraph(paragraph, state);
      },
      tableStart: () => {},
      cellStart: () => {},
      tableEnd: () => {},
      unread: () => {},
      tracked: () => {}
    });
  };
  if (isW(part.root, "footnotes") || isW(part.root, "endnotes")) {
    for (const note of part.root.elements ?? []) {
      if (note.type === "element") {
        readUnder(note);
        endStory(state);
      }
    }
  } else {
    readUnder(part.root);
  }
  return state.fields;
};
var bookmarksOf = (part) => {
  const bookmarks = [];
  walkElements(part.root, (element) => {
    if (isW(element, "bookmarkStart")) {
      bookmarks.push({
        name: wAttr(element, "name") ?? "",
        id: wAttr(element, "id") ?? "",
        part: part.path
      });
    }
  });
  return bookmarks;
};
var headerFooterPaths = ({ pkg }) => [...pkg.documentRelationships.values()].filter(({ type, targetMode }) => (type === RELATIONSHIP_TYPES.header || type === RELATIONSHIP_TYPES.footer) && targetMode !== "External").map(({ target }) => pkg.resolveDocumentTarget(target)).filter((path) => pkg.paths.has(path));
var readHeaderFooterParts = async (analyzed) => {
  const parts = [];
  for (const path of headerFooterPaths(analyzed)) {
    const xml = await readPartText(analyzed.pkg, path);
    if (Result.isError(xml)) {
      return xml;
    }
    const part = xml.value === null ? null : readRawPart(path, xml.value);
    if (part === null) {
      return Result.err(new TemplatePlanError({
        message: `The part ${path} could not be read.`,
        code: "xml-unreadable",
        part: path
      }));
    }
    parts.push(part);
  }
  return Result.ok(parts);
};
var inspectAnalyzedTemplate = async (analyzed) => {
  const { pkg, story, document, footnotes, endnotes, manifest } = analyzed;
  const fields = story.state.fields.map((field) => {
    const inspected = fieldOf(pkg.documentPath, field);
    const block = story.paragraphs[field.paragraphOrdinal];
    if (block !== undefined) {
      inspected.blockId = block.topLevelId;
    }
    const endBlock = story.paragraphs[field.endParagraphOrdinal];
    if (endBlock !== undefined && field.closed) {
      inspected.endBlockId = endBlock.topLevelId;
    }
    return inspected;
  });
  const bookmarks = bookmarksOf(document);
  const headersAndFooters = await readHeaderFooterParts(analyzed);
  if (Result.isError(headersAndFooters)) {
    return headersAndFooters;
  }
  const others = [...headersAndFooters.value];
  for (const notes of [footnotes, endnotes]) {
    if (notes.part !== null) {
      others.push(notes.part);
    }
  }
  for (const part of others) {
    fields.push(...partFields(part).map((field) => fieldOf(part.path, field)));
    bookmarks.push(...bookmarksOf(part));
  }
  const effectParts = [
    document,
    ...[
      [analyzed.numberingPath, analyzed.numberingXml],
      [analyzed.stylesPath, analyzed.stylesXml]
    ].flatMap(([path, xml]) => {
      const part = path === null || xml === null ? null : readRawPart(path, xml);
      return part === null ? [] : [part];
    }),
    ...headersAndFooters.value
  ];
  return Result.ok({
    ...manifest,
    invisibleEffects: effectParts.flatMap((part) => findInvisibleEffects(part).map(({ effect, owner }) => ({
      part: part.path,
      effect,
      owner
    }))),
    styles: inspectStyles(analyzed),
    numbering: inspectNumbering(analyzed),
    fields,
    sections: inspectSections(analyzed),
    bookmarks
  });
};
var inspectDocxTemplate = async (docx) => await guarded(async () => {
  const analyzed = await analyzeDocument(docx);
  if (Result.isError(analyzed)) {
    return Result.err(analyzed.error);
  }
  return await inspectAnalyzedTemplate(analyzed.value);
});
export {
  headerFooterPaths,
  inspectAnalyzedTemplate,
  inspectDocxTemplate,
  partFields,
  readHeaderFooterParts
};
