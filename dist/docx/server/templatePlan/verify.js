// src/docx/server/templatePlan/verify.ts
import { Result } from "better-result";
import { isNumberingReference } from "../../numberingReference.js";
import { parseSettings } from "../../settingsParser.js";
import { validateDocxConformance } from "../validateDocxConformance.js";
import {
  analyzeDocument,
  analyzeKeptForm,
  analyzeSource,
  bookmarkEncloses,
  bookmarkTargetsOf,
  viewOf
} from "./blocks.js";
import {
  applyRefCaseFormat,
  fieldBookmarkOf,
  keepsShiftReturnSpacing,
  refCaseFormat
} from "./builders.js";
import {
  countEffects,
  findInvisibleEffects
} from "./effects.js";
import {
  linkAddress,
  linkAddressKey,
  templateCharacterStyles
} from "./emit.js";
import {
  emphasisSignature,
  readDirectEmphasis,
  signatureHighlight,
  signatureWithoutHighlight
} from "./emphasis.js";
import { partFields, readHeaderFooterParts } from "./inspect.js";
import { styleNumbering } from "./labels.js";
import { linkStyleFor } from "./linkStyle.js";
import { guarded, readPartText } from "./package.js";
import {
  hyperlinkFieldLink,
  paragraphPieces,
  piecesContent,
  resolvePlan,
  segmentPieces,
  withPlanColors
} from "./plan.js";
import {
  objectFingerprint,
  objectTargets,
  readStoryResources,
  relationshipIdsOf
} from "./resources.js";
import { tableRowRevisions } from "./revisions.js";
import {
  baseSectionOf,
  keptSectionEnds,
  outputSectionStarts,
  verifyCarriedHeaders
} from "./sourceHeaders.js";
import {
  createStoryState,
  endStory,
  isCodeOnlyField,
  isFormField,
  isSelfNumberingField,
  readParagraph,
  toggleOf,
  walkBlocks
} from "./story.js";
import { sourceTableStylesFor } from "./tableStyle.js";
import {
  integerOrNull,
  isW,
  rangeOf,
  readRawPart,
  twipsOrNull,
  walkElements,
  wAttr,
  wChild,
  wChildren,
  wChildVal,
  wName
} from "./xml.js";
var PROMPTING_FIELD_KINDS = new Set(["FILLIN", "ASK"]);
var NOTE_REFERENCE_KINDS = new Set([
  "footnoteReference",
  "endnoteReference"
]);
var BOOKMARK_FIELD_KINDS = new Set([
  "REF",
  "PAGEREF",
  "NOTEREF"
]);
var emptyContent = () => ({
  text: "",
  signatures: [],
  links: [],
  marks: []
});
var revisionMarks = ({ kind, author, date, deleted, mark, within }, at, length) => {
  const by = `${author}:${date ?? ""}`;
  if (kind === "del") {
    const inside = within === undefined ? "" : `:in:${within.author}:${within.date ?? ""}`;
    return [`${at}:del:${by}:${deleted ?? ""}${inside}`];
  }
  if (mark === true) {
    return [`${at}:mark:${by}`];
  }
  return Array.from({ length: Math.max(length, 1) }, (_unused, offset) => `${at + offset}:ins:${by}`);
};
var appendUnit = (content, {
  kind,
  text,
  signature,
  link,
  element,
  instruction,
  revision,
  checkbox,
  origin
}, resources) => {
  content.text += text;
  for (let unit = 0;unit < text.length; unit += 1) {
    content.signatures.push(signature);
    content.links.push(link);
  }
  const at = content.text.length - text.length;
  if (revision !== null) {
    content.marks.push(...revisionMarks(revision, at, text.length));
  }
  if (checkbox) {
    content.marks.push(`${at}:checkbox`);
  }
  if (kind === "pageBreak") {
    content.marks.push(`${at}:break:${wAttr(element, "type") ?? "page"}`);
  } else if (kind === "selfNumber") {
    content.marks.push(`${at}:number:${instruction ?? ""}`);
  } else if (kind === "formField") {
    content.marks.push(`${at}:form:${instruction ?? ""}`);
  } else if (kind === "codeField") {
    content.marks.push(`${at}:code:${instruction ?? ""}`);
  } else if (kind === "object" && element !== null) {
    content.marks.push(`${at}:object:${objectFingerprint(element)}:${objectTargets(element, origin, resources).join(",")}`);
  }
};
var appendParagraphBreak = (content) => {
  content.text += `
`;
  content.signatures.push("");
  content.links.push("");
};
var expectedContent = (pieces, resources, content = emptyContent()) => {
  for (const piece of pieces) {
    appendUnit(content, {
      kind: piece.kind,
      text: piece.text,
      signature: piece.signature,
      link: linkAddressKey(linkAddress(piece.link, resources.relationships[piece.origin])),
      element: piece.atom?.element ?? null,
      instruction: piece.atom?.instruction ?? null,
      revision: piece.atom?.revision ?? null,
      checkbox: piece.atom?.checkbox !== undefined,
      origin: piece.origin
    }, resources);
  }
  return content;
};
var outputContent = ({
  read,
  origin,
  resources,
  styles,
  content = emptyContent()
}) => {
  for (const atom of read.atoms) {
    const link = linkAddressKey(linkAddress(atom.link, resources.relationships[origin]));
    const isNoteReference = NOTE_REFERENCE_KINDS.has(atom.kind);
    const styleId = wChildVal(atom.runProperties, "rStyle");
    let expectedStyle = null;
    if (atom.kind === "footnoteReference") {
      expectedStyle = styles.footnoteReference;
    } else if (atom.kind === "endnoteReference") {
      expectedStyle = styles.endnoteReference;
    } else if (link !== "" || atom.link?.kind === "anchor") {
      expectedStyle = styles.hyperlink;
    }
    const stated = isNoteReference ? "" : emphasisSignature(readDirectEmphasis(atom.runProperties));
    appendUnit(content, {
      kind: atom.kind,
      text: atom.text,
      signature: styleId === null || styleId === expectedStyle ? stated : `${stated};rStyle=${styleId}`,
      link,
      element: atom.element,
      instruction: atom.instruction ?? null,
      revision: atom.revision ?? null,
      checkbox: atom.checkbox !== undefined,
      origin
    }, resources);
  }
  return content;
};
var sameList = (left, right) => left.length === right.length && left.every((entry, index) => entry === right[index]);
var sameReading = (left, right) => left.text === right.text && sameList(left.links, right.links) && sameList(left.marks, right.marks);
var countSpans = (signatures, project) => {
  let count = 0;
  let previous = "";
  for (const signature of signatures) {
    const value = project(signature);
    if (value !== "" && value !== previous) {
      count += 1;
    }
    previous = value;
  }
  return count;
};
var emphasisSpans = (signatures) => countSpans(signatures, signatureWithoutHighlight);
var highlightSpans = (signatures) => countSpans(signatures, (signature) => signatureHighlight(signature) ?? "");
var tally = (target, signatures) => {
  target.emphasis += emphasisSpans(signatures);
  target.highlight += highlightSpans(signatures);
};
var nestedParagraphs = (story, topLevelId) => story.order.filter((block) => block.topLevelId === topLevelId && block.read !== null);
var noteReferenceIds = (atoms, kind) => atoms.flatMap((atom) => {
  const id = atom.kind === kind ? wAttr(atom.element, "id") : null;
  return id === null ? [] : [id];
});
var sourceNoteContent = ({
  note,
  source,
  origin,
  fields,
  resources
}) => {
  const content = emptyContent();
  for (const [index, read] of note.paragraphs.entries()) {
    if (index > 0) {
      appendParagraphBreak(content);
    }
    expectedContent(paragraphPieces({ read, context: source, origin, fields }), resources, content);
  }
  return content;
};
var outputNoteContent = ({
  note,
  ...options
}) => {
  const content = emptyContent();
  for (const [index, read] of note.paragraphs.entries()) {
    if (index > 0) {
      appendParagraphBreak(content);
    }
    outputContent({ ...options, read, content });
  }
  return content;
};
var countByKind = (part, fields) => {
  const counts = new Map;
  for (const { kind } of fields) {
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return [...counts].map(([kind, count]) => ({ part, kind, count }));
};
var partText = (part) => {
  const state = createStoryState();
  const texts = [];
  const readUnder = (container) => {
    walkBlocks(container, {
      paragraph: (paragraph) => {
        texts.push(readParagraph(paragraph, state).text);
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
  return texts.join(`
`);
};
var occurrences = (text, needle) => {
  if (needle === "") {
    return 0;
  }
  let count = 0;
  let from = text.indexOf(needle);
  while (from !== -1) {
    count += 1;
    from = text.indexOf(needle, from + needle.length);
  }
  return count;
};
var CONFORMANCE_RANK = {
  conformant: 2,
  indeterminate: 1,
  invalid: 0
};
var NUMBER_SWITCH = /\\[nrw]\b/u;
var tabStopsKey = (tabs) => tabs === null ? null : wChildren(tabs, "tab").map((tab) => `${wAttr(tab, "val") ?? ""}@${String(twipsOrNull(wAttr(tab, "pos")) ?? wAttr(tab, "pos"))}${wAttr(tab, "leader") === null ? "" : `;${wAttr(tab, "leader") ?? ""}`}`).join(",");
var indentKey = (left, hanging, firstLine) => [left, hanging, firstLine].map((side) => side ?? "").join(":");
var spacingKey = (before, after, line = null, lineRule = null) => before === null && after === null && line === null ? null : `${before === null ? "" : String(before)}:${after === null ? "" : String(after)}${line === null ? "" : `:${String(line)}/${lineRule ?? "auto"}`}`;
var CHARACTER_INDENTS = [
  "leftChars",
  "startChars",
  "hangingChars",
  "firstLineChars"
];
var characterIndentKey = (indent) => CHARACTER_INDENTS.flatMap((name) => {
  const value = wAttr(indent, name);
  return value === null ? [] : [`;${name}=${value}`];
}).join("");
var statedProperties = (paragraph) => {
  const properties = wChild(paragraph, "pPr");
  const numbering = wChild(properties, "numPr");
  const indent = wChild(properties, "ind");
  return {
    styleId: wChildVal(properties, "pStyle"),
    numId: integerOrNull(wChildVal(numbering, "numId")),
    ilvl: integerOrNull(wChildVal(numbering, "ilvl")),
    pageBreakBefore: toggleOf(wChild(properties, "pageBreakBefore")) === true,
    keepNext: toggleOf(wChild(properties, "keepNext")) === true,
    indent: indent === null ? null : `${indentKey(twipsOrNull(wAttr(indent, "left") ?? wAttr(indent, "start")), twipsOrNull(wAttr(indent, "hanging")), twipsOrNull(wAttr(indent, "firstLine")))}${characterIndentKey(indent)}`,
    tabStops: tabStopsKey(wChild(properties, "tabs")),
    alignment: wChildVal(properties, "jc"),
    spacing: spacingKey(twipsOrNull(wAttr(wChild(properties, "spacing"), "before")), twipsOrNull(wAttr(wChild(properties, "spacing"), "after")), twipsOrNull(wAttr(wChild(properties, "spacing"), "line")), wAttr(wChild(properties, "spacing"), "lineRule")),
    endsSection: wChild(properties, "sectPr") !== null
  };
};
var sameStated = (before, after) => before.styleId === after.styleId && before.pageBreakBefore === after.pageBreakBefore && before.keepNext === after.keepNext && before.indent === after.indent && before.tabStops === after.tabStops && before.alignment === after.alignment && before.spacing === after.spacing && before.endsSection === after.endsSection && before.numId === after.numId && before.ilvl === after.ilvl;
var segmentLength = (segment) => piecesContent(segment.kind === "piece" ? [segment.piece] : segment.pieces).text.length;
var tableShape = (block) => JSON.stringify((block.block.cells ?? []).map(({ row, col, blockIds }) => [
  row,
  col,
  blockIds.length
]));
var isRebuilt = (field, spans) => spans !== undefined && field.resultStart >= 0 && spans.some(({ start, end }) => start < field.resultStart + field.result.length && field.resultStart < end);
var reportTemplatePlanOutput = async ({
  source,
  template,
  output,
  plan,
  resolved,
  options
}) => {
  const keepsRevisions = source.manifest.trackedChangesKept !== undefined;
  const analyzedOutput = keepsRevisions ? await analyzeKeptForm(output) : await analyzeDocument(output);
  if (Result.isError(analyzedOutput)) {
    return analyzedOutput;
  }
  const out = analyzedOutput.value;
  const issues = [];
  const sourceTableStyles = sourceTableStylesFor(template, source);
  const leftUntagged = out.story.state.formattingRevisions + out.story.state.untaggedRevisions + out.footnotes.state.formattingRevisions + out.footnotes.state.untaggedRevisions + out.endnotes.state.formattingRevisions + out.endnotes.state.untaggedRevisions;
  if (keepsRevisions && leftUntagged > 0) {
    issues.push({
      code: "revision-left",
      message: `The output holds ${String(leftUntagged)} tracked change(s) the source's kept changes do not account for.`
    });
  }
  if (source.manifest.trackedChangesResolved !== undefined && out.manifest.trackedChanges > 0) {
    issues.push({
      code: "revision-left",
      message: `The output holds ${String(out.manifest.trackedChanges)} tracked change(s).`
    });
  }
  const warnings = [
    ...source.manifest.warnings.map((warning) => `Source: ${warning}`),
    ...out.story.warnings
  ];
  const sourceResourcesRead = await readStoryResources(source);
  if (Result.isError(sourceResourcesRead)) {
    return sourceResourcesRead;
  }
  const outputResourcesRead = await readStoryResources(out);
  if (Result.isError(outputResourcesRead)) {
    return outputResourcesRead;
  }
  const templateResourcesRead = await readStoryResources(template);
  if (Result.isError(templateResourcesRead)) {
    return templateResourcesRead;
  }
  const sourceResources = sourceResourcesRead.value;
  const outputResources = outputResourcesRead.value;
  const templateResources = templateResourcesRead.value;
  const characterStyles = {
    ...templateCharacterStyles(template),
    hyperlink: linkStyleFor(template, source).styleId
  };
  const slotBlocks = new Map;
  for (const item of resolved.items) {
    if (item.kind === "slot") {
      slotBlocks.set(item.paragraph, item.templateBlock);
    }
  }
  for (const slot of resolved.nestedSlots) {
    slotBlocks.set(slot.paragraph, slot.templateBlock);
  }
  const slottedTemplateBlocks = new Set(slotBlocks.values());
  const emptiedTemplateBlocks = new Set(resolved.emptied);
  const { emptiedContents } = resolved;
  const plannedProperties = (paragraph) => {
    const slot = slotBlocks.get(paragraph);
    if (slot !== undefined) {
      return statedProperties(slot.element);
    }
    const { styleId, numbering, pageBreakBefore, keepNext, alignment } = paragraph;
    const spacing = paragraph.spacing === null ? null : spacingKey(paragraph.spacing.before ?? null, paragraph.spacing.after ?? null, paragraph.spacing.line ?? null, paragraph.spacing.line === undefined ? null : paragraph.spacing.lineRule ?? "auto");
    const endsSection = paragraph.endsSection !== null;
    const indent = paragraph.indent === null ? null : indentKey(paragraph.indent.left, paragraph.indent.hanging, paragraph.indent.firstLine);
    const tabStops = paragraph.tabStops === null ? null : paragraph.tabStops.map((stop) => `${stop.alignment}@${String(stop.position)}${stop.leader === undefined ? "" : `;${stop.leader}`}`).join(",");
    if (numbering.kind === "direct") {
      return {
        styleId,
        numId: numbering.numId,
        ilvl: numbering.ilvl,
        pageBreakBefore,
        keepNext,
        indent,
        tabStops,
        alignment,
        spacing,
        endsSection
      };
    }
    const cancelsList = numbering.kind === "none" && styleNumbering(styleId ?? template.defaultStyleId, template.styles, template.numbering)?.kind === "reference";
    return {
      styleId,
      numId: cancelsList ? 0 : null,
      ilvl: null,
      pageBreakBefore,
      keepNext,
      indent,
      tabStops,
      alignment,
      spacing,
      endsSection
    };
  };
  const checkProperties = (planned, stated, blockId) => {
    if (stated.styleId !== planned.styleId) {
      issues.push({
        code: "style-mismatch",
        message: `Block ${blockId} has the style ${stated.styleId ?? "(none)"}, the plan gives it ${planned.styleId ?? "(none)"}.`,
        blockId
      });
    }
    if (stated.numId !== planned.numId || stated.ilvl !== planned.ilvl) {
      issues.push({
        code: "numbering-mismatch",
        message: `Block ${blockId} is not in the list, or at the level, the plan gives it.`,
        blockId
      });
    }
    if (stated.pageBreakBefore !== planned.pageBreakBefore) {
      issues.push({
        code: "page-start-mismatch",
        message: planned.pageBreakBefore ? `Block ${blockId} does not start the new page the plan gives it.` : `Block ${blockId} starts a new page the plan does not give it.`,
        blockId
      });
    }
    if (stated.keepNext !== planned.keepNext || stated.indent !== planned.indent || stated.tabStops !== planned.tabStops || stated.alignment !== planned.alignment || stated.spacing !== planned.spacing) {
      issues.push({
        code: "paragraph-format-mismatch",
        message: `Block ${blockId} does not carry the keep-with-next, the indent, the tab stops, the alignment or the spacing the plan gives it.`,
        blockId
      });
    }
    if (stated.endsSection !== planned.endsSection) {
      issues.push({
        code: "section-mismatch",
        message: planned.endsSection ? `Block ${blockId} does not end the section the plan gives it.` : `Block ${blockId} ends a section the plan does not give it.`,
        blockId
      });
    }
  };
  const outputOf = new Map;
  const templateOutputIds = new Set;
  const missing = (message) => {
    issues.push({ code: "block-missing", message });
  };
  const assign = (paragraph, block) => {
    if (paragraph === undefined) {
      return;
    }
    if (block === undefined || block.read === null) {
      missing(`Source block ${paragraph.parts.at(0)?.block.block.id ?? "?"} has no paragraph in the output.`);
      return;
    }
    outputOf.set(paragraph, block);
  };
  const tableOutputs = new Map;
  const mapTable = (cells, sourceTable, outputTable) => {
    const tableId = sourceTable.block.id;
    tableOutputs.set(tableId, outputTable.block.id);
    if (!sameList(tableRowRevisions(sourceTable.element), tableRowRevisions(outputTable.element))) {
      missing(`Source table ${tableId} does not keep its inserted and deleted rows.`);
      return;
    }
    const sourceCells = sourceTable.block.cells ?? [];
    const outputCells = outputTable.block.cells ?? [];
    if (sourceCells.length !== outputCells.length || sourceCells.some(({ row, col }, index) => outputCells[index]?.row !== row || outputCells[index]?.col !== col)) {
      missing(`Source table ${tableId} does not keep its rows and cells.`);
      return;
    }
    for (const [index, sourceCell] of sourceCells.entries()) {
      const sourceBlocks = sourceCell.blockIds.map((id) => source.story.byId.get(id));
      const outputBlocks = (outputCells[index]?.blockIds ?? []).map((id) => out.story.byId.get(id));
      const last = sourceBlocks.at(-1);
      const closing = last === undefined || last.read === null ? 1 : 0;
      const added = closing === 1 ? outputBlocks.at(-1) : undefined;
      if (outputBlocks.length !== sourceBlocks.length + closing || closing === 1 && (added?.read === undefined || added.read === null || added.read.atoms.length > 0)) {
        missing(`A cell of source table ${tableId} does not keep its blocks.`);
        continue;
      }
      for (const [position, sourceBlock] of sourceBlocks.entries()) {
        const outputBlock = outputBlocks[position];
        if (sourceBlock === undefined) {
          continue;
        }
        if (sourceBlock.read !== null) {
          assign(cells.get(sourceBlock.element), outputBlock);
        } else if (outputBlock === undefined || outputBlock.read !== null) {
          missing(`Source table ${sourceBlock.block.id} is not in the output.`);
        } else {
          mapTable(cells, sourceBlock, outputBlock);
        }
      }
    }
  };
  const outputTopLevel = out.story.topLevel;
  for (const [position, item] of resolved.items.entries()) {
    const block = outputTopLevel[position];
    switch (item.kind) {
      case "template": {
        if (block === undefined || block.block.kind !== item.block.block.kind) {
          missing(`Template block ${item.block.block.id} is not where the plan puts it.`);
          break;
        }
        templateOutputIds.add(block.block.id);
        const templateNested = nestedParagraphs(template.story, item.block.block.id);
        const outputNested = nestedParagraphs(out.story, block.block.id);
        const keptAsWritten = templateNested.length === outputNested.length && tableShape(item.block) === tableShape(block) && templateNested.every((templateParagraph, index) => {
          const outputParagraph = outputNested[index];
          if (outputParagraph === undefined || templateParagraph.read === null || outputParagraph.read === null) {
            return false;
          }
          if (slottedTemplateBlocks.has(templateParagraph)) {
            return true;
          }
          if (emptiedTemplateBlocks.has(templateParagraph)) {
            return outputParagraph.read.text === "" && outputParagraph.read.inlineObjects === 0;
          }
          const before = statedProperties(templateParagraph.element);
          const after = statedProperties(outputParagraph.element);
          if (resolved.contentsTails.has(templateParagraph)) {
            return sameStated(before, after) && templateParagraph.read.text.endsWith(outputParagraph.read.text);
          }
          const textKept = emptiedContents.get(templateParagraph);
          if (textKept !== undefined) {
            return sameStated(before, after) && outputParagraph.read.text === templateParagraph.read.text.slice(0, textKept);
          }
          const was = outputContent({
            read: templateParagraph.read,
            origin: "document",
            resources: templateResources,
            styles: characterStyles
          });
          const is = outputContent({
            read: outputParagraph.read,
            origin: "document",
            resources: outputResources,
            styles: characterStyles
          });
          return sameStated(before, after) && sameReading(was, is) && sameList(was.signatures, is.signatures);
        });
        if (!keptAsWritten) {
          issues.push({
            code: "template-mismatch",
            message: `Template block ${item.block.block.id} does not read as the template has it.`,
            blockId: item.block.block.id
          });
        }
        for (const slot of resolved.nestedSlots) {
          if (slot.templateBlock.topLevelId !== item.block.block.id) {
            continue;
          }
          assign(slot.paragraph, outputNested[templateNested.indexOf(slot.templateBlock)]);
        }
        break;
      }
      case "paragraph":
        assign(item.paragraph, block);
        break;
      case "separator":
        if (block?.read === null || block?.read === undefined || block.read.atoms.length > 0) {
          missing("An empty paragraph that parts two tables is not in place.");
        }
        break;
      case "slot":
        assign(item.paragraph, block);
        break;
      case "table": {
        if (block === undefined || block.read !== null) {
          missing(`Source table ${item.block.block.id} is not in the output.`);
          break;
        }
        mapTable(item.cells, item.block, block);
        const tableStyle = wChildVal(wChild(block.element, "tblPr"), "tblStyle");
        const expected = item.styleId ?? sourceTableStyles.styleFor(item.block.element);
        if (tableStyle !== expected) {
          issues.push({
            code: "style-mismatch",
            message: `Table ${item.block.block.id} has the style ${tableStyle ?? "(none)"}, the plan gives it ${expected ?? "(none)"}.`,
            blockId: item.block.block.id
          });
        }
        break;
      }
      default:
    }
  }
  if (outputTopLevel.length !== resolved.items.length) {
    missing(`The plan places ${resolved.items.length} block(s), the output holds ${outputTopLevel.length}.`);
  }
  const pageIssue = (page, section) => page !== undefined && (section === undefined || section.orientation !== page.orientation || section.size.width !== page.width || section.size.height !== page.height || page.margins !== undefined && (section.margins.top !== page.margins.top || section.margins.right !== page.margins.right || section.margins.bottom !== page.margins.bottom || section.margins.left !== page.margins.left));
  for (const [paragraph, block] of outputOf) {
    if (pageIssue(paragraph.endsSection?.page, out.manifest.sections[block.block.sectionIndex])) {
      issues.push({
        code: "section-mismatch",
        message: `The section block ${paragraph.parts.at(0)?.block.block.id ?? "?"} ends does not have the page the plan gives it.`
      });
    }
  }
  if (pageIssue(plan.lastSection?.page, out.manifest.sections.at(-1))) {
    issues.push({
      code: "section-mismatch",
      message: "The last section does not have the page the plan gives it."
    });
  }
  const comparisons = new Map;
  const spans = {
    source: { emphasis: 0, highlight: 0 },
    expected: { emphasis: 0, highlight: 0 },
    output: { emphasis: 0, highlight: 0 }
  };
  const resolvedParagraphs = [...new Set(resolved.byBlockId.values())];
  for (const paragraph of resolvedParagraphs) {
    tally(spans.expected, paragraph.signatures);
    const block = outputOf.get(paragraph);
    const blockId = paragraph.parts.at(0)?.block.block.id ?? "";
    if (block === undefined || block.read === null) {
      comparisons.set(paragraph, {
        text: "mismatch",
        emphasis: "mismatch",
        output: null
      });
      continue;
    }
    const expected = expectedContent(segmentPieces(paragraph.segments), sourceResources);
    const actual = outputContent({
      read: block.read,
      origin: "document",
      resources: outputResources,
      styles: characterStyles
    });
    tally(spans.output, actual.signatures);
    checkProperties(plannedProperties(paragraph), statedProperties(block.element), blockId);
    const text = sameReading(actual, expected) ? "identical" : "mismatch";
    const emphasis = sameList(actual.signatures, expected.signatures) ? "identical" : "mismatch";
    if (block.read.openFieldsAtStart > 0 || block.read.atoms.some(({ fields }) => fields.some((index) => out.story.state.fields[index]?.paragraphOrdinal !== block.read?.ordinal))) {
      issues.push({
        code: "field-unbalanced",
        message: `Block ${blockId} sits inside a field of the template.`,
        blockId
      });
    }
    if (text === "mismatch") {
      issues.push({
        code: "text-mismatch",
        message: `Block ${blockId} does not read back as its source text, links, breaks and objects.`,
        blockId
      });
    }
    if (emphasis === "mismatch" && text === "identical") {
      issues.push({
        code: "emphasis-mismatch",
        message: `Block ${blockId} lost or gained emphasis or highlight.`,
        blockId
      });
    }
    comparisons.set(paragraph, { text, emphasis, output: block });
  }
  for (const block of source.story.order) {
    if (block.read !== null) {
      tally(spans.source, piecesContent(paragraphPieces({
        read: block.read,
        context: source,
        origin: "document",
        fields: source.story.state.fields
      })).signatures);
    }
  }
  const noteCounts = (kind, sourceNotes, outputNotes, templateNotes) => {
    const origin = kind === "footnoteReference" ? "footnotes" : "endnotes";
    const counts = {
      source: sourceNotes.notes.length,
      expected: 0,
      output: 0,
      identical: 0,
      mismatch: 0,
      templateLeftOut: templateNotes.notes.filter(({ id }) => !outputNotes.byId.has(id)).length
    };
    for (const note of sourceNotes.notes) {
      tally(spans.source, sourceNoteContent({
        note,
        source,
        origin,
        fields: sourceNotes.state.fields,
        resources: sourceResources
      }).signatures);
    }
    const outputIdOf = new Map;
    const seenOutput = new Set;
    for (const paragraph of resolvedParagraphs) {
      const blockId = paragraph.parts.at(0)?.block.block.id ?? "";
      const expectedIds = noteReferenceIds(segmentPieces(paragraph.segments).map(({ kind: pieceKind, atom }) => ({
        kind: pieceKind,
        element: atom?.element ?? null
      })), kind);
      const outputIds = noteReferenceIds(outputOf.get(paragraph)?.read?.atoms ?? [], kind);
      for (const [index, sourceId] of expectedIds.entries()) {
        const outputId = outputIds[index];
        if (outputIdOf.has(sourceId)) {
          if (outputIdOf.get(sourceId) !== outputId) {
            issues.push({
              code: "note-mismatch",
              message: `Two references to note ${sourceId} of the source lead to different notes.`,
              blockId
            });
          }
          continue;
        }
        outputIdOf.set(sourceId, outputId);
        counts.expected += 1;
        const sourceNote = sourceNotes.byId.get(sourceId);
        const outputNote = outputId === undefined ? undefined : outputNotes.byId.get(outputId);
        const reused = outputId !== undefined && seenOutput.has(outputId);
        if (outputId !== undefined && !reused) {
          seenOutput.add(outputId);
          counts.output += 1;
        }
        const expected = sourceNote === undefined ? null : sourceNoteContent({
          note: sourceNote,
          source,
          origin,
          fields: sourceNotes.state.fields,
          resources: sourceResources
        });
        const actual = outputNote === undefined ? null : outputNoteContent({
          note: outputNote,
          origin,
          resources: outputResources,
          styles: characterStyles
        });
        if (expected !== null) {
          tally(spans.expected, expected.signatures);
        }
        if (actual !== null) {
          tally(spans.output, actual.signatures);
        }
        if (!reused && expected !== null && actual !== null && outputNote?.hasOtherBlocks === false && sameReading(actual, expected) && sameList(actual.signatures, expected.signatures)) {
          counts.identical += 1;
          continue;
        }
        counts.mismatch += 1;
        issues.push({
          code: "note-mismatch",
          message: `Note ${sourceId} of the source does not read back identical.`,
          blockId
        });
      }
    }
    return counts;
  };
  const footnotes = noteCounts("footnoteReference", source.footnotes, out.footnotes, template.footnotes);
  const endnotes = noteCounts("endnoteReference", source.endnotes, out.endnotes, template.endnotes);
  const outputBookmarks = new Map;
  for (const block of out.story.order) {
    for (const { name } of block.read?.bookmarks ?? []) {
      outputBookmarks.set(name, block);
    }
  }
  const referenceResults = [];
  const referencesOf = new Map;
  for (const entry of resolved.references) {
    referencesOf.set(entry.paragraph, [
      ...referencesOf.get(entry.paragraph) ?? [],
      entry
    ]);
  }
  for (const [paragraph, entries] of referencesOf) {
    const block = outputOf.get(paragraph);
    const fields = (block?.read?.fieldIndices ?? []).map((index) => out.story.state.fields[index]).filter((field) => field?.kind === "REF" || field?.kind === "PAGEREF");
    let offset = 0;
    const ordered = paragraph.segments.flatMap((segment) => {
      const at = offset;
      offset += segmentLength(segment);
      const entry = segment.kind === "reference" ? entries.find(({ reference }) => reference === segment.reference) : undefined;
      return entry === undefined ? [] : [{ entry, at }];
    });
    for (const [index, { entry, at }] of ordered.entries()) {
      const field = fields[index];
      const bookmark = resolved.bookmarks.get(entry.target)?.name ?? "";
      const targetBlock = outputOf.get(entry.target);
      const written = entry.target.writtenLabel?.text ?? "";
      const lead = written !== "" && targetBlock?.block.text.startsWith(written) === true ? written : "";
      const hasNumberSwitch = NUMBER_SWITCH.test(entry.reference.instruction);
      const usesNumber = /\\n\b/u.test(entry.reference.instruction);
      let predictedText = null;
      if (targetBlock !== undefined && entry.reference.field !== "PAGEREF") {
        if (!hasNumberSwitch) {
          predictedText = targetBlock.block.selfNumbers === undefined ? targetBlock.block.text.slice(lead.length) : null;
        } else if (usesNumber) {
          const number = /\\t\b/u.test(entry.reference.instruction) ? targetBlock.label?.numberOnly ?? null : targetBlock.label?.paragraphNumber ?? null;
          predictedText = number === null ? null : applyRefCaseFormat(number, refCaseFormat(entry.reference.instruction));
        }
      }
      let status = "ok";
      if (field === undefined || fieldBookmarkOf(field.instruction) !== bookmark || field.instruction.trim() !== entry.instruction.trim() || comparisons.get(paragraph)?.text === "identical" && (field.paragraphOrdinal !== block?.read?.ordinal || field.resultStart !== at)) {
        status = "missing-field";
      } else if (targetBlock === undefined || outputBookmarks.get(bookmark) !== targetBlock || !bookmarkEncloses(targetBlock.read, bookmark, lead)) {
        status = "missing-bookmark";
      } else if (field.result !== entry.reference.expectedText) {
        status = "cache-mismatch";
      }
      if (status !== "ok") {
        issues.push({
          code: "reference-broken",
          message: `A reference in block ${entry.reference.blockId} to ${entry.reference.targetBlockId} is ${status}.`,
          blockId: entry.reference.blockId
        });
      }
      referenceResults.push({
        blockId: entry.reference.blockId,
        targetBlockId: entry.reference.targetBlockId,
        bookmark,
        instruction: entry.reference.instruction,
        expectedText: entry.reference.expectedText,
        cachedText: field?.result ?? null,
        replacedText: entry.replacedText,
        predictedText,
        status
      });
    }
  }
  const outputNumbering = out.numberingPath === null || out.numberingXml === null ? null : readRawPart(out.numberingPath, out.numberingXml);
  const numberingMismatch = (message) => {
    issues.push({
      code: "numbering-mismatch",
      message,
      ...out.numberingPath === null ? {} : { part: out.numberingPath }
    });
  };
  for (const mint of resolved.mints) {
    const instance = wChildren(outputNumbering?.root, "num").find((element) => integerOrNull(wAttr(element, "numId")) === mint.numId);
    if (instance === undefined || integerOrNull(wChildVal(instance, "abstractNumId")) !== mint.abstractNumId) {
      numberingMismatch(`List ${mint.numId} is not an instance of list definition ${mint.abstractNumId}.`);
      continue;
    }
    for (const [level, start] of mint.starts) {
      const override = wChildren(instance, "lvlOverride").find((element) => integerOrNull(wAttr(element, "ilvl")) === level);
      if (integerOrNull(wChildVal(override, "startOverride")) !== start) {
        numberingMismatch(`Level ${level} of list ${mint.numId} does not start at ${start}.`);
      }
    }
  }
  for (const { numId } of resolved.sourceLists) {
    const instance = wChildren(outputNumbering?.root, "num").find((element) => integerOrNull(wAttr(element, "numId")) === numId);
    const abstractNumId = integerOrNull(wChildVal(instance, "abstractNumId"));
    if (instance === undefined || !wChildren(outputNumbering?.root, "abstractNum").some((element) => integerOrNull(wAttr(element, "abstractNumId")) === abstractNumId)) {
      numberingMismatch(`The kept source list ${numId} has no definition.`);
    }
  }
  for (const patch of plan.numberingPatches ?? []) {
    const definition = wChildren(outputNumbering?.root, "abstractNum").find((element) => integerOrNull(wAttr(element, "abstractNumId")) === patch.abstractNumId);
    const level = wChildren(definition, "lvl").find((element) => integerOrNull(wAttr(element, "ilvl")) === patch.ilvl);
    const planned = {
      start: patch.start === undefined ? undefined : String(patch.start),
      numFmt: patch.numFmt,
      suff: patch.suff,
      lvlText: patch.lvlText
    };
    if (patch.isLgl !== undefined && toggleOf(wChild(level, "isLgl")) === true !== patch.isLgl) {
      numberingMismatch(`Level ${patch.ilvl} of list definition ${patch.abstractNumId} does not carry the planned isLgl.`);
    }
    for (const [name, value] of Object.entries(planned)) {
      if (value !== undefined && wChildVal(level, name) !== value) {
        numberingMismatch(`Level ${patch.ilvl} of list definition ${patch.abstractNumId} does not carry the planned ${name}.`);
      }
    }
    const fonts = wChild(wChild(level, "rPr"), "rFonts");
    if (patch.font !== undefined && (["ascii", "hAnsi", "eastAsia", "cs"].some((name) => wAttr(fonts, name) !== patch.font) || ["asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"].some((name) => wAttr(fonts, name) !== null))) {
      numberingMismatch(`Level ${patch.ilvl} of list definition ${patch.abstractNumId} is not set in the planned face.`);
    }
    const indent = wChild(wChild(level, "pPr"), "ind");
    for (const [name, value] of Object.entries(patch.indent ?? {})) {
      if (twipsOrNull(wAttr(indent, name)) !== value) {
        numberingMismatch(`Level ${patch.ilvl} of list definition ${patch.abstractNumId} does not carry the planned ${name} indent.`);
      }
    }
    const excluded = [
      ["hanging", "firstLine"],
      ["firstLine", "hanging"]
    ];
    for (const [stated, other] of excluded) {
      if (patch.indent?.[stated] !== undefined && wAttr(indent, other) !== null) {
        numberingMismatch(`Level ${patch.ilvl} of list definition ${patch.abstractNumId} keeps a ${other} indent beside the planned ${stated} one.`);
      }
    }
  }
  const bookmarkNames = new Map;
  const bump = (map, key) => {
    map.set(key, (map.get(key) ?? 0) + 1);
  };
  const checkedParts = [
    { origin: "document", part: out.document }
  ];
  for (const [origin, notes] of [
    ["footnotes", out.footnotes],
    ["endnotes", out.endnotes]
  ]) {
    if (notes.part !== null) {
      checkedParts.push({ origin, part: notes.part });
    }
  }
  for (const { origin, part } of checkedParts) {
    const bookmarkStarts = new Map;
    const bookmarkEnds = new Map;
    const endsBeforeStart = new Set;
    const dangling = {
      relationships: new Set,
      styles: new Set,
      numbering: new Set
    };
    walkElements(part.root, (element) => {
      const name = wName(element);
      if (name === "bookmarkStart") {
        bump(bookmarkStarts, wAttr(element, "id") ?? "");
        bump(bookmarkNames, wAttr(element, "name") ?? "");
      } else if (name === "bookmarkEnd") {
        const id = wAttr(element, "id") ?? "";
        if (!bookmarkStarts.has(id)) {
          endsBeforeStart.add(id);
        }
        bump(bookmarkEnds, id);
      } else if (name === "pStyle" || name === "rStyle" || name === "tblStyle") {
        const styleId = wAttr(element, "val");
        if (styleId !== null && !out.styles.has(styleId)) {
          dangling.styles.add(styleId);
        }
      } else if (name === "numId") {
        const numId = integerOrNull(wAttr(element, "val")) ?? undefined;
        if (isNumberingReference(numId) && out.numbering?.hasNumbering(numId) !== true) {
          dangling.numbering.add(String(numId));
        }
      }
    });
    for (const id of relationshipIdsOf(part.root)) {
      const relationship = outputResources.relationships[origin].get(id);
      if (relationship === undefined || relationship.targetMode !== "External" && !out.pkg.paths.has(outputResources.resolveTarget(origin, relationship.target))) {
        dangling.relationships.add(id);
      }
    }
    for (const [id, count] of bookmarkStarts) {
      if (count !== 1 || bookmarkEnds.get(id) !== 1) {
        issues.push({
          code: "bookmark-dangling",
          message: `Bookmark id ${id} is not one start and one end.`,
          part: part.path
        });
      }
    }
    for (const id of endsBeforeStart) {
      issues.push({
        code: "bookmark-dangling",
        message: `Bookmark ${id} ends before it starts.`,
        part: part.path
      });
    }
    for (const id of dangling.relationships) {
      issues.push({
        code: "relationship-dangling",
        message: `Relationship ${id} of ${part.path} leads nowhere.`,
        part: part.path
      });
    }
    for (const styleId of dangling.styles) {
      issues.push({
        code: "style-dangling",
        message: `Style ${styleId} is used and not defined.`,
        part: part.path
      });
    }
    for (const numId of dangling.numbering) {
      issues.push({
        code: "numbering-dangling",
        message: `List ${numId} is used and not defined.`,
        part: part.path
      });
    }
  }
  for (const [name, count] of bookmarkNames) {
    if (count > 1) {
      issues.push({
        code: "bookmark-dangling",
        message: `Bookmark name ${name} is used ${count} times.`,
        part: out.pkg.documentPath
      });
    }
  }
  for (const block of out.story.order) {
    const atoms = block.read?.atoms ?? [];
    for (const [kind, notes] of [
      ["footnoteReference", out.footnotes],
      ["endnoteReference", out.endnotes]
    ]) {
      for (const id of noteReferenceIds(atoms, kind)) {
        if (!notes.byId.has(id)) {
          issues.push({
            code: "note-dangling",
            message: `Block ${block.block.id} refers to the missing note ${id}.`,
            blockId: block.block.id
          });
        }
      }
    }
  }
  for (const { path, state } of [
    { path: out.pkg.documentPath, state: out.story.state },
    { path: out.footnotes.path, state: out.footnotes.state },
    { path: out.endnotes.path, state: out.endnotes.state }
  ]) {
    if (state.open.length > 0 || state.strayFieldEnds > 0) {
      issues.push({
        code: "field-unbalanced",
        message: "Complex field marks do not pair up: a kept template field was split.",
        ...path === null ? {} : { part: path }
      });
    }
  }
  const outputParts = [];
  const outputHeadersAndFooters = await readHeaderFooterParts(out);
  if (Result.isError(outputHeadersAndFooters)) {
    return outputHeadersAndFooters;
  }
  for (const part of outputHeadersAndFooters.value) {
    outputParts.push({
      part: part.path,
      fields: partFields(part),
      text: partText(part)
    });
  }
  for (const notes of [out.footnotes, out.endnotes]) {
    if (notes.part !== null) {
      outputParts.push({
        part: notes.part.path,
        fields: notes.state.fields,
        text: partText(notes.part)
      });
    }
  }
  const writtenOrdinals = new Set([...outputOf.values()].map((block) => block.read?.ordinal ?? -1));
  const templateFields = out.story.state.fields.filter((field) => !writtenOrdinals.has(field.paragraphOrdinal) && templateOutputIds.has(out.story.paragraphs[field.paragraphOrdinal]?.topLevelId ?? ""));
  const leftoverFields = [
    ...countByKind(out.pkg.documentPath, templateFields),
    ...outputParts.flatMap(({ part, fields }) => countByKind(part, fields))
  ];
  const settingsXml = await readPartText(out.pkg, out.pkg.partPath("settings"));
  if (Result.isError(settingsXml)) {
    return settingsXml;
  }
  const updatesOnOpen = parseSettings(settingsXml.value).updateFields === true;
  const allFields = [
    ...out.story.state.fields,
    ...outputParts.flatMap(({ fields }) => fields)
  ];
  let nestedUnfrozen = 0;
  for (const field of allFields) {
    if (updatesOnOpen && PROMPTING_FIELD_KINDS.has(field.kind)) {
      issues.push({
        code: "prompting-field-left",
        message: `A ${field.kind} field would prompt when fields update on open.`
      });
    } else if (resolved.freezeKinds.has(field.kind) && field.nestedInCode) {
      nestedUnfrozen += 1;
    } else if (resolved.freezeKinds.has(field.kind)) {
      issues.push({
        code: "field-not-frozen",
        message: `A ${field.kind} field the plan freezes is still live.`
      });
    }
  }
  if (nestedUnfrozen > 0) {
    warnings.push(`${nestedUnfrozen} field(s) of a frozen kind sit inside another field's code and stay live.`);
  }
  if (plan.compat?.doNotExpandShiftReturn === true && (settingsXml.value === null || !keepsShiftReturnSpacing(settingsXml.value))) {
    issues.push({
      code: "compat-mismatch",
      message: "The compatibility setting the plan switches on is not on in the output."
    });
  }
  const updateOnOpen = plan.fields?.updateOnOpen;
  if (updateOnOpen !== undefined && updateOnOpen !== updatesOnOpen) {
    issues.push({
      code: "update-fields-mismatch",
      message: "The update-on-open setting is not what the plan asks for."
    });
  }
  for (const field of templateFields) {
    const bookmark = BOOKMARK_FIELD_KINDS.has(field.kind) ? fieldBookmarkOf(field.instruction) : null;
    if (bookmark !== null && !bookmarkNames.has(bookmark)) {
      warnings.push(`A kept ${field.kind} field points at the bookmark ${bookmark}, which the output does not hold; its cached text is stale until fields update.`);
    }
  }
  const keptToc = templateFields.filter(({ kind }) => kind === "TOC").length;
  const emptiedToc = Math.min(keptToc, resolved.emptiedContents.size);
  if (emptiedToc > 0) {
    warnings.push(`${emptiedToc} table of contents field(s) show no entries until fields update: the template's cached entries were taken out.`);
  }
  if (keptToc > emptiedToc) {
    warnings.push(`${keptToc - emptiedToc} table of contents field(s) keep the template's cached entries until fields update.`);
  }
  const keptTemplateIds = new Set(resolved.keptTemplateBlocks.map(({ block }) => block.id));
  const frozenFields = [];
  if (resolved.freezeKinds.size > 0) {
    const slotOrdinals = new Set(resolved.nestedSlots.map(({ templateBlock }) => templateBlock.read?.ordinal ?? -1));
    const frozenIn = (fields) => fields.filter(({ kind, nestedInCode }) => resolved.freezeKinds.has(kind) && !nestedInCode);
    frozenFields.push(...countByKind(template.pkg.documentPath, frozenIn(template.story.state.fields).filter((field) => !slotOrdinals.has(field.paragraphOrdinal) && keptTemplateIds.has(template.story.paragraphs[field.paragraphOrdinal]?.topLevelId ?? ""))));
    for (const notes of [template.footnotes, template.endnotes]) {
      if (notes.path !== null) {
        frozenFields.push(...countByKind(notes.path, frozenIn(notes.state.fields)));
      }
    }
    const templateHeadersAndFooters = await readHeaderFooterParts(template);
    if (Result.isError(templateHeadersAndFooters)) {
      return templateHeadersAndFooters;
    }
    for (const part of templateHeadersAndFooters.value) {
      frozenFields.push(...countByKind(part.path, frozenIn(partFields(part))));
    }
  }
  const effectsOf = (path, xml) => {
    const part = path === null || xml === null ? null : readRawPart(path, xml);
    return part === null ? [] : findInvisibleEffects(part);
  };
  const keptRanges = [
    ...resolved.keptTemplateBlocks.map(({ element }) => element),
    ...resolved.items.flatMap((item) => item.kind === "slot" ? [item.templateBlock.element] : [])
  ].flatMap((element) => {
    const range = rangeOf(element);
    return range === null ? [] : [range];
  });
  const templateHeaderFooterParts = await readHeaderFooterParts(template);
  if (Result.isError(templateHeaderFooterParts)) {
    return templateHeaderFooterParts;
  }
  const effectParts = [
    {
      part: out.pkg.documentPath,
      before: findInvisibleEffects(template.document).filter(({ range }) => keptRanges.some((kept) => range.start >= kept.start && range.end <= kept.end)),
      after: findInvisibleEffects(out.document)
    },
    {
      part: template.numberingPath,
      before: effectsOf(template.numberingPath, template.numberingXml),
      after: effectsOf(out.numberingPath, out.numberingXml)
    },
    {
      part: template.stylesPath,
      before: effectsOf(template.stylesPath, template.stylesXml),
      after: effectsOf(out.stylesPath, out.stylesXml)
    },
    ...templateHeaderFooterParts.value.map((part) => ({
      part: part.path,
      before: findInvisibleEffects(part),
      after: findInvisibleEffects(outputHeadersAndFooters.value.find(({ path }) => path === part.path) ?? part)
    }))
  ];
  let sourceHeaders;
  if (plan.sourceHeaders === "keep") {
    const carried = await verifyCarriedHeaders({
      source,
      template,
      output: out,
      starts: outputSectionStarts(source, keptSectionEnds(resolved)),
      base: baseSectionOf(template.body, plan.bodySection)
    });
    if (Result.isError(carried)) {
      return carried;
    }
    sourceHeaders = carried.value.report;
    for (const kind of carried.value.mismatched) {
      issues.push({
        code: "header-mismatch",
        message: `The output's ${kind} does not read as the template's followed by the source's.`
      });
    }
  }
  const textEffects = {
    removed: [],
    left: []
  };
  for (const { part, before, after } of effectParts) {
    if (part === null) {
      continue;
    }
    const left = countEffects(part, after);
    textEffects.left.push(...left);
    for (const { effect, count } of countEffects(part, before)) {
      const kept = left.find((entry) => entry.effect === effect)?.count ?? 0;
      if (count > kept) {
        textEffects.removed.push({ part, effect, count: count - kept });
      }
    }
  }
  const filler = [];
  const documentText = out.story.order.flatMap(({ read }) => read === null ? [] : [read.text]).join(`
`);
  for (const text of options?.fillerStrings ?? []) {
    for (const { part, text: haystack } of [
      { part: out.pkg.documentPath, text: documentText },
      ...outputParts
    ]) {
      const count = occurrences(haystack, text);
      if (count > 0) {
        filler.push({ text, part, count });
      }
    }
  }
  if (filler.length > 0) {
    warnings.push(`${filler.length} filler string(s) of the template are still in the output.`);
  }
  const blocks = [];
  const counts = {
    sourceBlocks: source.story.order.length,
    placed: 0,
    merged: 0,
    omitted: 0,
    templateBlocksKept: resolved.keptTemplateBlocks.length,
    textIdentical: 0,
    textMismatch: 0,
    emphasisMismatch: 0,
    labelChanged: 0,
    labelLost: 0,
    labelAsText: 0,
    pageStarts: 0,
    sectionEnds: 0,
    tableSeparators: resolved.items.filter(({ kind }) => kind === "separator").length
  };
  const tables = new Map;
  for (const block of source.story.order) {
    const { id } = block.block;
    const omitReason = resolved.omitted.get(block.topLevelId) ?? resolved.omitted.get(id);
    if (omitReason !== undefined) {
      counts.omitted += 1;
      blocks.push({
        blockId: id,
        outputBlockId: null,
        disposition: "omitted",
        text: "omitted",
        emphasis: "omitted",
        sourceLabel: block.block.label,
        outputLabel: null,
        omitReason
      });
      continue;
    }
    if (block.read === null) {
      const result = {
        blockId: id,
        outputBlockId: tableOutputs.get(id) ?? null,
        disposition: block.parentId === null ? "placed" : "nested",
        text: "identical",
        emphasis: "identical",
        sourceLabel: null,
        outputLabel: null
      };
      counts.placed += 1;
      tables.set(id, result);
      blocks.push(result);
      continue;
    }
    const paragraph = resolved.byBlockId.get(id);
    const comparison = paragraph === undefined ? undefined : comparisons.get(paragraph);
    const partIndex = paragraph?.parts.findIndex((part) => part.block === block) ?? -1;
    const part = paragraph?.parts[partIndex];
    const leads = partIndex === 0;
    const strippedLabel = part?.strippedPrefix.trim() ?? "";
    const sourceLabel = block.block.label ?? (strippedLabel === "" ? null : strippedLabel);
    const outputLabel = leads ? comparison?.output?.block.label ?? null : null;
    let disposition = "placed";
    if (!leads) {
      disposition = "merged";
    } else if (paragraph?.placement === "slot") {
      disposition = "slot";
    } else if (paragraph?.placement === "nested") {
      disposition = "nested";
    }
    const text = comparison?.text ?? "mismatch";
    const emphasis = comparison?.emphasis ?? "mismatch";
    if (disposition === "merged") {
      counts.merged += 1;
    } else {
      counts.placed += 1;
    }
    if (leads && paragraph?.pageBreakBefore === true) {
      counts.pageStarts += 1;
    }
    if (leads && paragraph !== undefined && paragraph.endsSection !== null) {
      counts.sectionEnds += 1;
    }
    if (text === "identical") {
      counts.textIdentical += 1;
    } else {
      counts.textMismatch += 1;
    }
    if (emphasis === "mismatch") {
      counts.emphasisMismatch += 1;
    }
    const labelAsText = part?.labelAsText ?? null;
    if (labelAsText !== null) {
      counts.labelAsText += 1;
    } else if (sourceLabel !== null && sourceLabel.trim() !== "" && outputLabel === null) {
      counts.labelLost += 1;
    } else if (sourceLabel !== null && outputLabel !== null && sourceLabel.trim() !== outputLabel.trim()) {
      counts.labelChanged += 1;
    }
    let tableId = block.parentId;
    while (tableId !== null) {
      const table = tables.get(tableId);
      if (table !== undefined && text === "mismatch") {
        table.text = "mismatch";
      }
      if (table !== undefined && emphasis === "mismatch") {
        table.emphasis = "mismatch";
      }
      tableId = source.story.byId.get(tableId)?.parentId ?? null;
    }
    blocks.push({
      blockId: id,
      outputBlockId: comparison?.output?.block.id ?? null,
      disposition,
      text,
      emphasis,
      ...part === undefined || part.strippedPrefix === "" ? {} : { strippedPrefix: part.strippedPrefix },
      ...part === undefined || part.droppedLead === null ? {} : { droppedLead: part.droppedLead },
      ...labelAsText === null ? {} : { labelAsText },
      sourceLabel,
      outputLabel
    });
  }
  if (counts.labelLost > 0) {
    warnings.push(`${counts.labelLost} block(s) showed a number or label in the source and render none.`);
  }
  if (counts.labelAsText > 0) {
    warnings.push(`${counts.labelAsText} block(s) carry their automatic number as text.`);
  }
  if (counts.labelChanged > 0) {
    warnings.push(`${counts.labelChanged} block(s) render a label that differs from the source's.`);
  }
  const placedReads = resolvedParagraphs.flatMap(({ parts }) => parts.flatMap(({ block }) => block.read === null ? [] : [{ id: block.block.id, read: block.read }]));
  const rebuiltSpans = new Map;
  for (const { reference } of resolved.references) {
    rebuiltSpans.set(reference.blockId, [
      ...rebuiltSpans.get(reference.blockId) ?? [],
      reference
    ]);
  }
  const droppedFields = new Map;
  const placedFormFields = new Map;
  let pageShapes = 0;
  for (const paragraph of new Set(resolved.byBlockId.values())) {
    for (const part of paragraph.parts) {
      pageShapes += part.droppedPageShapes;
    }
  }
  let internalHyperlinks = 0;
  const sourceBookmarks = bookmarkTargetsOf(source.story);
  const notLost = (anchor) => resolved.linkAnchors.has(anchor) || anchor !== "_top" && !sourceBookmarks.has(anchor);
  for (const { id, read } of placedReads) {
    for (const index of read.fieldIndices) {
      const field = source.story.state.fields[index];
      if (field !== undefined && hyperlinkFieldLink(field) === null && !isSelfNumberingField(field.kind) && !isRebuilt(field, rebuiltSpans.get(id)) && !(isCodeOnlyField(field.kind) && field.resultStart < 0)) {
        droppedFields.set(field.kind, (droppedFields.get(field.kind) ?? 0) + 1);
      }
      if (field !== undefined && isFormField(field)) {
        placedFormFields.set(field.kind, (placedFormFields.get(field.kind) ?? 0) + 1);
      }
    }
    let previous = null;
    for (const { link } of read.atoms) {
      const lost = link !== null && linkAddress(link, sourceResources.relationships.document) === null && !(link.kind === "anchor" && notLost(link.anchor));
      if (lost && link !== previous) {
        internalHyperlinks += 1;
      }
      previous = lost ? link : null;
    }
    for (const index of read.fieldIndices) {
      const field = source.story.state.fields[index];
      const link = field === undefined ? null : hyperlinkFieldLink(field);
      if (link?.kind === "anchor" && !notLost(link.anchor)) {
        internalHyperlinks += 1;
      }
    }
  }
  const sectionBreaks = source.story.paragraphs.filter((block) => block.read?.hasSectionBreak === true).length;
  const omittedBlocks = source.story.order.filter((block) => resolved.omitted.has(block.topLevelId) || resolved.omitted.has(block.block.id));
  let omittedBreaks = 0;
  for (const block of omittedBlocks) {
    for (const atom of block.read?.atoms ?? []) {
      if (atom.kind === "pageBreak") {
        omittedBreaks += 1;
      }
    }
  }
  const omittedLabels = omittedBlocks.filter(({ block }) => block.label !== null).length;
  if (omittedBreaks > 0) {
    warnings.push(`${omittedBreaks} page or column break(s) of the source sit in omitted blocks.`);
  }
  if (omittedLabels > 0) {
    warnings.push(`${omittedLabels} omitted block(s) showed a number or label in the source.`);
  }
  const sourceComments = plan.comments === "keep" ? {
    kept: out.story.state.comments,
    leftOut: Math.max(0, source.manifest.comments - out.story.state.comments)
  } : undefined;
  const droppedComments = sourceComments === undefined ? source.story.state.comments : sourceComments.leftOut;
  if (droppedComments > 0) {
    warnings.push(`${droppedComments} comment(s) of the source are not carried over.`);
  }
  const outputFormFields = new Map;
  for (const field of out.story.state.fields) {
    if (isFormField(field)) {
      outputFormFields.set(field.kind, (outputFormFields.get(field.kind) ?? 0) + 1);
    }
  }
  for (const [kind, placed] of placedFormFields) {
    const left = (droppedFields.get(kind) ?? 0) - Math.min(placed, outputFormFields.get(kind) ?? 0);
    if (left > 0) {
      droppedFields.set(kind, left);
    } else {
      droppedFields.delete(kind);
    }
  }
  if (droppedFields.size > 0) {
    warnings.push("Fields of the source are carried over as their cached text.");
  }
  if (internalHyperlinks > 0) {
    warnings.push(`${internalHyperlinks} link(s) to bookmarks of the source are carried over as text.`);
  }
  if (sectionBreaks > 0) {
    warnings.push(`${sectionBreaks} section break(s) of the source are not carried over.`);
  }
  const [conformance, templateConformance] = await Promise.all([
    validateDocxConformance(output),
    validateDocxConformance(template.pkg.bytes)
  ]);
  if (CONFORMANCE_RANK[conformance.status] < CONFORMANCE_RANK[templateConformance.status]) {
    issues.push({
      code: "conformance",
      message: `The output package is ${conformance.status}; the template is ${templateConformance.status}.`
    });
  }
  const predicted = referenceResults.filter(({ predictedText }) => predictedText !== null);
  const predictionMismatch = predicted.filter(({ predictedText, expectedText }) => predictedText !== expectedText).length;
  if (predictionMismatch > 0) {
    warnings.push(`${predictionMismatch} reference(s) cache a text that differs from the target's rendered label.`);
  }
  const textChanging = referenceResults.filter(({ expectedText, replacedText }) => expectedText !== replacedText).length;
  if (textChanging > 0) {
    warnings.push(`${textChanging} reference(s) show a text that differs from the source's wording.`);
  }
  let updateFields = "unchanged";
  if (updateOnOpen === true) {
    updateFields = "set";
  } else if (updateOnOpen === false) {
    updateFields = "cleared";
  }
  return Result.ok({
    version: 1,
    ok: issues.length === 0,
    sourceSha256: source.manifest.sha256,
    templateSha256: template.manifest.sha256,
    outputSha256: out.manifest.sha256,
    ...source.manifest.trackedChangesResolved === undefined ? {} : { trackedChanges: source.manifest.trackedChangesResolved },
    ...source.manifest.trackedChangesKept === undefined ? {} : { trackedChangesKept: source.manifest.trackedChangesKept },
    blocks,
    counts,
    footnotes,
    endnotes,
    emphasisSpans: {
      source: spans.source.emphasis,
      expected: spans.expected.emphasis,
      output: spans.output.emphasis
    },
    highlightSpans: {
      source: spans.source.highlight,
      expected: spans.expected.highlight,
      output: spans.output.highlight
    },
    references: {
      planned: resolved.references.length,
      ok: referenceResults.filter(({ status }) => status === "ok").length,
      textChanging,
      predictionMismatch,
      results: referenceResults
    },
    leftovers: {
      fields: leftoverFields,
      frozenFields,
      filler,
      templateBlockIds: resolved.keptTemplateBlocks.map(({ block }) => block.id)
    },
    dropped: {
      comments: droppedComments,
      sourceFields: [...droppedFields].map(([kind, count]) => ({
        kind,
        count
      })),
      internalHyperlinks,
      sectionBreaks,
      pageShapes
    },
    textEffects,
    updateFields,
    ...sourceHeaders === undefined ? {} : { sourceHeaders },
    ...sourceComments === undefined ? {} : { sourceComments },
    conformance: {
      status: conformance.status,
      templateStatus: templateConformance.status,
      issues: [...conformance.issues]
    },
    issues,
    warnings
  });
};
var verifyUnguarded = async ({
  source,
  template,
  output,
  plan,
  options
}) => {
  const analyzedSource = (await analyzeSource(source, viewOf(plan))).map((document) => withPlanColors(document, plan));
  if (Result.isError(analyzedSource)) {
    return analyzedSource;
  }
  const analyzedTemplate = await analyzeDocument(template);
  if (Result.isError(analyzedTemplate)) {
    return analyzedTemplate;
  }
  const resolved = resolvePlan(analyzedSource.value, analyzedTemplate.value, plan);
  if (Result.isError(resolved)) {
    return resolved;
  }
  return await reportTemplatePlanOutput({
    source: analyzedSource.value,
    template: analyzedTemplate.value,
    output,
    plan,
    resolved: resolved.value,
    options
  });
};
var verifyTemplatePlanOutput = async (input) => await guarded(async () => await verifyUnguarded(input));
export {
  reportTemplatePlanOutput,
  verifyTemplatePlanOutput
};
