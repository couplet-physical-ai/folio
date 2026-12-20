// src/controller/canonicalStructure.ts
import { panic, Result } from "better-result";
import { CellSelection } from "prosemirror-tables";
import {
  headingOutlineLevel,
  NO_PARAGRAPH_NUMBERING,
  paragraphNumberingReference,
  resolveParagraphNumbering
} from "@stll/docx-core/model";
import {
  DOCUMENT_OP_TYPES,
  editorParagraphGroups,
  editorPositionAtPhysicalPosition,
  idKey,
  OP_STORIES,
  physicalPositionAtEditorOffset,
  sectionReferenceCarry
} from "@stll/docx-core/ops";
import {
  CanonicalSessionError
} from "../canonical/canonicalSession.js";
import {
  BUILT_IN_STYLE_NAME,
  createBuiltInStyleIndex
} from "../docx/builtInStyles.js";
import { createNote } from "../docx/noteReferenceMark.js";
import {
  getCachedNumberingMap,
  numberingLevelUsesBulletMarker
} from "../docx/numberingParser.js";
import { cloneParagraphWithoutPropertySource } from "../docx/paragraphPropertySource.js";
import { visitDocxParagraphs } from "../docx/paragraphTraversal.js";
import { canonicalCellSelectionRanges } from "../prosemirror/canonicalSelectionRange.js";
import { listRequestsForMarker } from "../prosemirror/listAutoformatMarkers.js";
import {
  normalizeDirectIndentationForNewListItem,
  unusedListInstanceFor
} from "../prosemirror/listNumbering.js";
import {
  effectiveParagraphNumbering,
  paragraphNumberingSourcesFromBoundary
} from "../prosemirror/numberingAttr.js";
import {
  tabIndentIntents,
  tabKeyAction
} from "../prosemirror/paragraphIndentStep.js";
import { paragraphIndentationFromFormatting } from "../prosemirror/paragraphIndentation.js";
import { createStyleResolver } from "../prosemirror/styles/styleResolver.js";
import {
  CANONICAL_CONDITION
} from "../types/canonicalCapabilities.js";
import { readModel } from "../types/documentModel.js";
import { maxOf } from "../utils/extremes.js";
import { collectHeadings } from "../utils/headingCollector.js";
import { itemBefore } from "../utils/listItems.js";
import { prepareContentControlValue } from "./canonicalContentControlValue.js";
var DEFAULT_TOC_PAGE_WIDTH_TWIPS = 12240;
var DEFAULT_TOC_MARGIN_TWIPS = 1440;
var currentSectionEndpoint = (paragraph) => {
  const current = paragraph.sectionProperties;
  if (current !== undefined)
    return { type: "present", value: current };
  if (Object.hasOwn(paragraph, "sectionProperties"))
    return { type: "undefined" };
  return { type: "omitted" };
};
var refuse = (message, condition) => Result.err(new CanonicalSessionError({
  ground: { condition },
  message,
  reason: "refused"
}));
var noChange = (message) => Result.err(new CanonicalSessionError({
  ground: { condition: CANONICAL_CONDITION.invalidRequest },
  message,
  reason: "noChange"
}));
var selectedParagraphs = (projection, state, topLevelOnly = false) => {
  const ids = new Set;
  const paragraphs = [];
  state.doc.nodesBetween(state.selection.from, state.selection.to, (node, position) => {
    if (node.type.name !== "paragraph" || typeof node.attrs["paraId"] !== "string")
      return;
    if (topLevelOnly && state.doc.resolve(position).depth !== 0)
      return;
    const id = node.attrs["paraId"];
    if (ids.has(id))
      return;
    ids.add(id);
    const paragraph = projection.paragraph(id)?.source;
    if (paragraph !== undefined)
      paragraphs.push(paragraph);
  });
  return paragraphs;
};
var effectiveNumbering = (paragraph) => effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
  numPr: paragraph?.formatting?.numPr,
  numPrFromStyle: paragraph?.formatting?.numPrFromStyle
}));
var numberingRemoval = (session) => {
  const styles = createStyleResolver(readModel(session.document).package.styles);
  return (paragraph, replacementStyleId) => {
    const resolvedStyleId = replacementStyleId === undefined ? paragraph.formatting?.styleId : replacementStyleId ?? undefined;
    return resolveParagraphNumbering(styles.resolveParagraphStyle(resolvedStyleId).paragraphFormatting?.numPr).kind === "reference" ? NO_PARAGRAPH_NUMBERING : null;
  };
};
var isCanonicalListParagraph = (paragraph) => effectiveNumbering(paragraph).kind === "reference";
var paragraphPositions = (projection, paragraphs) => {
  if (paragraphs.length === 0)
    return noChange("List changes require a paragraph selection.");
  const positions = [];
  for (const paragraph of paragraphs) {
    const address = projection.paragraph(paragraph.paraId ?? "");
    if (address === undefined)
      return refuse("A selected paragraph has no canonical address.", CANONICAL_CONDITION.stale);
    const index = address.container.findIndex((item) => item === paragraph);
    if (index < 0)
      return refuse("A selected paragraph is missing from its block container.", CANONICAL_CONDITION.stale);
    positions.push({ container: address.container, index, paragraph });
  }
  return Result.ok(positions);
};
var GONE_ON_ACCEPT = new Set([
  "deletion",
  "moveFrom",
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd"
]);
var goesOnAccept = (paragraph) => (paragraph.pPrMark?.kind === "del" || paragraph.pPrMark?.kind === "moveFrom") && paragraph.content.every(({ type }) => GONE_ON_ACCEPT.has(type));
var referencedNumIds = (document) => {
  const referenced = new Set;
  visitDocxParagraphs({ documentBody: document.package.document }, (paragraph) => {
    if (goesOnAccept(paragraph))
      return;
    for (const numPr of [
      paragraph.formatting?.numPr,
      paragraph.formatting?.numPrFromStyle
    ])
      if (numPr?.kind === "reference")
        referenced.add(numPr.numId);
    for (const change of paragraph.propertyChanges ?? [])
      if (change.previousFormatting?.numPr?.kind === "reference")
        referenced.add(change.previousFormatting.numPr.numId);
  });
  return referenced;
};
var isEmptyPlainSeparator = (block) => {
  if (block?.type !== "paragraph" || goesOnAccept(block))
    return false;
  if (isCanonicalListParagraph(block))
    return false;
  return block.content.every((node) => node.type === "run" && node.content.every((leaf) => leaf.type === "text" && leaf.text.trim().length === 0));
};
var neighborAcrossSeparators = (container, startIndex, step) => {
  let index = startIndex + step;
  while (index >= 0 && index < container.length) {
    const candidate = container.at(index);
    if (!isEmptyPlainSeparator(candidate))
      return candidate;
    index += step;
  }
  return;
};
var isListParagraphStyleId = (document, styleId) => {
  if (styleId === undefined)
    return false;
  if (styleId.toLowerCase() === "listparagraph")
    return true;
  const style = document.package.styles?.styles.find((entry) => entry.styleId === styleId);
  return style?.name?.toLowerCase() === "list paragraph";
};
var numberingIntent = (session, positions, request, story = OP_STORIES.MAIN) => {
  const definitions = readModel(session.document).package.numbering;
  const map = definitions === undefined ? undefined : getCachedNumberingMap(definitions);
  const container = positions.at(0)?.container ?? [];
  const first = positions.at(0)?.index ?? 0;
  const last = positions.at(-1)?.index ?? first;
  const acrossSeparators = request.format === undefined && request.start === undefined;
  const neighbors = acrossSeparators ? [
    itemBefore(container, first),
    container.at(last + 1),
    neighborAcrossSeparators(container, first, -1),
    neighborAcrossSeparators(container, last, 1)
  ] : [itemBefore(container, first), container.at(last + 1)];
  const neighbor = neighbors.find((item) => {
    if (item?.type !== "paragraph" || goesOnAccept(item) || item.formatting?.numPr?.kind !== "reference" || item.formatting.numPrFromStyle !== undefined)
      return false;
    const level = map?.getLevel(item.formatting.numPr.numId, item.formatting.numPr.ilvl ?? 0);
    if (level == null || numberingLevelUsesBulletMarker(level) !== (request.kind === "bullet"))
      return false;
    return request.format === undefined || level.numFmt === request.format.numFmt && level.lvlText === request.format.lvlText;
  });
  let numId;
  let ilvl = 0;
  let target;
  const unused = map === undefined ? undefined : unusedListInstanceFor(map, referencedNumIds(readModel(session.document)), request);
  if (neighbor?.type === "paragraph" && neighbor.formatting?.numPr?.kind === "reference") {
    numId = neighbor.formatting.numPr.numId;
    ilvl = neighbor.formatting.numPr.ilvl ?? 0;
    target = { type: "existing", numId };
  } else if (unused !== undefined) {
    numId = unused;
    target = { type: "existing", numId };
  } else {
    numId = maxOf(definitions?.nums.map((num) => num.numId) ?? [], 0) + 1;
    const abstractNumId = maxOf(definitions?.abstractNums.map((num) => num.abstractNumId) ?? [], -1) + 1;
    const levels = Array.from({ length: 9 }, (_, level) => ({
      ilvl: level,
      start: level === 0 ? request.start ?? 1 : 1,
      numFmt: request.kind === "bullet" ? "bullet" : request.format?.numFmt ?? "decimal",
      lvlText: request.kind === "bullet" ? "•" : (request.format?.lvlText ?? "%1.").replaceAll("%1", `%${level + 1}`),
      suffix: "tab",
      pPr: {
        indentLeft: (level + 1) * 720,
        indentFirstLine: 360,
        hangingIndent: true
      }
    }));
    target = {
      type: "new",
      num: { numId, abstractNumId },
      abstractNum: { abstractNumId, multiLevelType: "multilevel", levels }
    };
  }
  return {
    type: "setList",
    target,
    items: positions.map(({ paragraph }) => ({
      at: {
        story,
        blockId: paragraph.paraId ?? "",
        offset: 0
      },
      ilvl
    }))
  };
};
var placeInSelectedCells = (state, commands) => {
  const { selection } = state;
  if (!(selection instanceof CellSelection))
    return commands;
  const ranges = canonicalCellSelectionRanges(selection);
  const first = ranges.at(0);
  const last = ranges.at(-1);
  if ((first === undefined || last === undefined) && commands.some(({ type }) => type === "insertNote" || type === "generateTOC"))
    return null;
  return commands.flatMap((command) => {
    switch (command.type) {
      case "insertNote":
        return last === undefined ? [] : [{ ...command, at: last.to }];
      case "generateTOC":
        return first === undefined ? [] : [{ ...command, at: first.from }];
      case "deleteNote":
        return ranges.some(({ from, to }) => from <= command.from && command.from <= to) ? [command] : [];
      default:
        return [command];
    }
  });
};
var prepareCanonicalCommands = (session, state, requested, story = OP_STORIES.MAIN) => {
  if (story !== OP_STORIES.MAIN && requested.some(({ type }) => type === "setSectionBreak" || type === "removeSectionBreak" || type === "insertNote" || type === "deleteNote" || type === "generateTOC"))
    return refuse("Section breaks, notes and tables of contents go in the main story.", CANONICAL_CONDITION.invalidRequest);
  const projected = session.projectStory(story);
  if (projected.isErr())
    return projected;
  const projection = projected.value;
  const commands = placeInSelectedCells(state, requested);
  if (commands === null)
    return refuse("The selected cells hold no text for a note or a table of contents.", CANONICAL_CONDITION.invalidRequest);
  const replacements = commands.filter((command) => command.type === "replaceText");
  if (replacements.length > 0) {
    if (replacements.length !== commands.length)
      return refuse("A text replacement must be prepared on its own.", CANONICAL_CONDITION.invalidRequest);
    const [only] = replacements;
    if (only !== undefined && replacements.length === 1)
      return session.prepareReplace(state, {
        from: only.from,
        to: only.to,
        text: only.text,
        story
      });
    const intents = [];
    for (const replacement of replacements) {
      const edges = projection.rangeEdgesAt(replacement.from, replacement.to);
      const from = projection.inputAddressAt(replacement.from, edges.start);
      if (from.isErr())
        return from;
      const to = projection.inputAddressAt(replacement.to, edges.end);
      if (to.isErr())
        return to;
      intents.push({
        type: "replaceText",
        from: from.value,
        to: to.value,
        text: replacement.text
      });
    }
    return session.prepareIntents(state, { intents });
  }
  const intents = [];
  const valueCommands = commands.filter((command) => command.type === "setContentControlValue");
  if (valueCommands.length > 0) {
    const [valueCommand] = valueCommands;
    if (valueCommand === undefined || commands.length !== 1)
      return refuse("A content control's value must be set on its own.", CANONICAL_CONDITION.invalidRequest);
    return prepareContentControlValue(session, state, valueCommand);
  }
  const sectionCommands = commands.filter((command) => command.type === "setSectionBreak" || command.type === "removeSectionBreak");
  if (sectionCommands.length > 0) {
    if (sectionCommands.length !== commands.length || sectionCommands.length !== 1)
      return refuse("A section change must be prepared on its own.", CANONICAL_CONDITION.invalidRequest);
    const paragraphs = selectedParagraphs(projection, state, true);
    if (paragraphs.length === 0)
      return refuse("Section breaks require a top-level document paragraph.", CANONICAL_CONDITION.invalidRequest);
    const command = sectionCommands.at(0) ?? panic("A section command was counted.");
    const endpoints = paragraphs.map((paragraph) => {
      const current = paragraph.sectionProperties;
      const expected = currentSectionEndpoint(paragraph);
      return {
        type: DOCUMENT_OP_TYPES.SET_SECTION_ENDPOINT,
        endpoint: {
          type: "paragraph",
          blockId: paragraph.paraId ?? panic("A projected paragraph needs an identity.")
        },
        expected,
        properties: command.type === "removeSectionBreak" ? { type: "omitted" } : {
          type: "present",
          value: { ...current, sectionStart: command.breakType }
        }
      };
    });
    if (command.type !== "removeSectionBreak")
      return session.prepareOperations(state, endpoints);
    const body = readModel(session.document).package.document;
    const removed = new Set(paragraphs.flatMap(({ paraId }) => paraId === undefined ? [] : [idKey(paraId)]));
    return session.prepareOperations(state, [
      ...endpoints,
      ...sectionReferenceCarry({
        before: body,
        after: {
          ...body,
          content: body.content.map((block) => {
            if (block.type !== "paragraph" || block.paraId === undefined || !removed.has(idKey(block.paraId)))
              return block;
            const { sectionProperties: _removed, ...unsectioned } = block;
            return unsectioned;
          })
        }
      })
    ]);
  }
  const paragraphs = selectedParagraphs(projection, state);
  const noteCommands = commands.filter((command) => command.type === "insertNote" || command.type === "deleteNote");
  if (noteCommands.length > 0) {
    if (noteCommands.length !== commands.length)
      return refuse("Note changes must be prepared on their own.", CANONICAL_CONDITION.invalidRequest);
    const ops = [];
    const ordered = noteCommands.toReversed();
    const blockIdGroups = session.freshBlockIds(ordered.map((command) => command.type === "insertNote" ? command.content.length : 0));
    if (blockIdGroups.isErr())
      return blockIdGroups;
    for (const [commandIndex, command] of ordered.entries()) {
      if (command.type === "deleteNote") {
        const at = projection.addressAt(command.from);
        if (at.isErr())
          return at;
        ops.push({
          type: DOCUMENT_OP_TYPES.REMOVE_NOTE,
          at: at.value,
          story: { kind: command.kind, id: command.id }
        });
        continue;
      }
      const at = projection.addressAt(command.at);
      if (at.isErr())
        return at;
      if (command.content.some((block) => block.type !== "paragraph"))
        return refuse("Canonical note insertion requires paragraph content.", CANONICAL_CONDITION.invalidRequest);
      const blockIds = blockIdGroups.value[commandIndex] ?? panic("A fresh identity group was reserved per note.");
      const content = command.content.map((block, index) => {
        if (block.type !== "paragraph")
          panic("Canonical note content was already validated.");
        return cloneParagraphWithoutPropertySource(block, {
          paraId: blockIds[index] ?? panic("A fresh identity was reserved per paragraph.")
        });
      });
      ops.push({
        type: DOCUMENT_OP_TYPES.ADD_NOTE,
        at: at.value,
        note: command.kind === "footnote" ? createNote("footnote", command.id, content) : createNote("endnote", command.id, content)
      });
    }
    return session.prepareOperations(state, ops);
  }
  for (const command of commands) {
    switch (command.type) {
      case "generateTOC": {
        const at = projection.addressAt(command.at);
        if (at.isErr())
          return at;
        const definitions = readModel(session.document).package.styles;
        const styles = createBuiltInStyleIndex(definitions?.styles ?? [], definitions?.docDefaults);
        const headings = [];
        for (const heading of collectHeadings(projection.doc, styles)) {
          const address = projection.addressAt(heading.pmPos + 1);
          if (address.isErr())
            return address;
          const outline = headingOutlineLevel(heading.level);
          if (outline?.kind !== "heading")
            return refuse("A TOC heading has an invalid outline level.", CANONICAL_CONDITION.invalidRequest);
          const styleId = styles.styleIdForTableOfContentsLevel(outline.level + 1);
          headings.push({
            blockId: address.value.blockId,
            text: heading.text,
            level: outline.level,
            ...styleId === undefined ? {} : { styleId }
          });
        }
        if (headings.length === 0)
          break;
        const titleStyleId = styles.styleIdForBuiltInName(BUILT_IN_STYLE_NAME.tocHeading);
        const section = readModel(session.document).package.document.content.find((item) => item.type === "paragraph" && (item.sectionProperties?.pageWidth ?? 0) > 0);
        const properties = section?.type === "paragraph" ? section.sectionProperties : undefined;
        intents.push({
          type: "generateTOC",
          at: at.value,
          title: command.title,
          headings,
          tabPosition: (properties?.pageWidth ?? DEFAULT_TOC_PAGE_WIDTH_TWIPS) - (properties?.marginLeft ?? DEFAULT_TOC_MARGIN_TWIPS) - (properties?.marginRight ?? DEFAULT_TOC_MARGIN_TWIPS),
          ...titleStyleId === undefined ? {} : { titleStyleId }
        });
        break;
      }
      case "setHyperlink":
      case "removeHyperlink":
      case "insertHyperlink": {
        const from = projection.addressAt(command.from);
        if (from.isErr())
          return from;
        const to = projection.addressAt(command.to);
        if (to.isErr())
          return to;
        intents.push({ ...command, from: from.value, to: to.value });
        break;
      }
      case "formatTable": {
        for (const target of command.targets) {
          const at = projection.addressAt(target.at);
          if (at.isErr())
            return at;
          const address = { story: at.value.story, blockId: at.value.blockId };
          switch (target.scope) {
            case "table":
              intents.push({
                type: "table",
                operation: {
                  type: DOCUMENT_OP_TYPES.SET_TABLE_PROPS,
                  ...address,
                  patch: target.patch
                }
              });
              break;
            case "row":
              intents.push({
                type: "table",
                operation: {
                  type: DOCUMENT_OP_TYPES.SET_ROW_PROPS,
                  ...address,
                  patch: target.patch
                }
              });
              break;
            case "cell":
              intents.push({
                type: "table",
                operation: {
                  type: DOCUMENT_OP_TYPES.SET_CELL_PROPS,
                  ...address,
                  patch: target.patch
                }
              });
              break;
            default: {
              const unreachable = target;
              return unreachable;
            }
          }
        }
        break;
      }
      case "editTableBlock": {
        const at = projection.addressAt(command.at);
        if (at.isErr())
          return at;
        intents.push({
          type: "tableBlock",
          operation: {
            ...command.edit,
            story: at.value.story,
            blockId: at.value.blockId
          }
        });
        break;
      }
      case "editTableRow": {
        const at = projection.addressAt(command.at);
        if (at.isErr())
          return at;
        intents.push({
          type: "tableRow",
          operation: {
            ...command.edit,
            story: at.value.story,
            blockId: at.value.blockId
          }
        });
        break;
      }
      case "editTable": {
        const at = projection.addressAt(command.at);
        if (at.isErr())
          return at;
        intents.push({
          type: "table",
          operation: {
            ...command.edit,
            story: at.value.story,
            blockId: at.value.blockId
          }
        });
        break;
      }
      case "selection":
        break;
      case "insertBreak": {
        const from = projection.addressAt(command.from);
        if (from.isErr())
          return from;
        const to = projection.addressAt(command.to);
        if (to.isErr())
          return to;
        intents.push({
          type: "insertAtom",
          from: from.value,
          to: to.value,
          atom: { type: "break", breakType: command.breakType }
        });
        break;
      }
      case "setSectionBreak":
      case "removeSectionBreak":
        return panic("Section commands are prepared before editor intents.");
      case "insertNote":
      case "deleteNote":
        return panic("Note commands are prepared before editor intents.");
      case "setContentControlValue":
        return panic("Control values are prepared before editor intents.");
      case "replaceText":
        return panic("Text replacements are prepared before editor intents.");
      case "formatRun": {
        const from = projection.addressAt(command.from);
        if (from.isErr())
          return from;
        const to = projection.addressAt(command.to);
        if (to.isErr())
          return to;
        intents.push({
          type: "formatRun",
          from: from.value,
          to: to.value,
          patch: command.patch
        });
        break;
      }
      case "formatParagraph": {
        const at = projection.addressAt(command.at);
        if (at.isErr())
          return at;
        intents.push({
          type: "formatParagraph",
          at: at.value,
          patch: command.patch
        });
        break;
      }
      case "toggleList": {
        const positions = paragraphPositions(projection, paragraphs);
        if (positions.isErr())
          return positions;
        const definitions = readModel(session.document).package.numbering;
        const map = definitions === undefined ? undefined : getCachedNumberingMap(definitions);
        const already = paragraphs.length > 0 && paragraphs.every((paragraph) => {
          const numPr = effectiveNumbering(paragraph);
          return numPr?.kind === "reference" && numberingLevelUsesBulletMarker(map?.getLevel(numPr.numId, numPr.ilvl ?? 0)) === (command.kind === "bullet");
        });
        if (!already) {
          const setList = numberingIntent(session, positions.value, { kind: command.kind === "bullet" ? "bullet" : "numbered" }, story);
          intents.push(setList);
          if (setList.type === "setList") {
            const targetIlvl = setList.items.at(0)?.ilvl ?? 0;
            const targetLevelPPr = setList.target.type === "new" ? setList.target.abstractNum?.levels.find(({ ilvl }) => ilvl === targetIlvl)?.pPr : map?.getLevel(setList.target.numId, targetIlvl)?.pPr;
            for (const { paragraph } of positions.value) {
              if (isCanonicalListParagraph(paragraph))
                continue;
              const direct = paragraphIndentationFromFormatting(paragraph.formatting);
              if (direct === undefined)
                continue;
              const normalized = normalizeDirectIndentationForNewListItem(direct, targetLevelPPr);
              const indentPatch = {};
              if (direct.indentLeft !== undefined && normalized?.indentLeft === undefined) {
                indentPatch["indentLeft"] = null;
              }
              if (direct.indentFirstLine !== undefined && normalized?.indentFirstLine === undefined) {
                indentPatch["indentFirstLine"] = null;
              }
              if (direct.hangingIndent !== undefined && normalized?.hangingIndent === undefined) {
                indentPatch["hangingIndent"] = null;
              }
              if (Object.keys(indentPatch).length > 0) {
                intents.push({
                  type: "formatParagraph",
                  at: {
                    story,
                    blockId: paragraph.paraId ?? "",
                    offset: 0
                  },
                  patch: indentPatch
                });
              }
            }
          }
          break;
        }
        const removed = numberingRemoval(session);
        const docModel = readModel(session.document);
        for (const paragraph of paragraphs) {
          const clearingListStyle = isListParagraphStyleId(docModel, paragraph.formatting?.styleId);
          intents.push({
            type: "formatParagraph",
            at: {
              story,
              blockId: paragraph.paraId ?? "",
              offset: 0
            },
            patch: {
              numPr: removed(paragraph, clearingListStyle ? null : undefined),
              ...clearingListStyle ? { styleId: null } : {}
            }
          });
        }
        break;
      }
      case "removeList": {
        const positions = paragraphPositions(projection, paragraphs);
        if (positions.isErr())
          return positions;
        const removed = numberingRemoval(session);
        const docModel = readModel(session.document);
        for (const paragraph of paragraphs) {
          const clearingListStyle = isListParagraphStyleId(docModel, paragraph.formatting?.styleId);
          intents.push({
            type: "formatParagraph",
            at: {
              story,
              blockId: paragraph.paraId ?? "",
              offset: 0
            },
            patch: {
              numPr: removed(paragraph, clearingListStyle ? null : undefined),
              ...clearingListStyle ? { styleId: null } : {}
            }
          });
        }
        break;
      }
      case "changeListLevel": {
        const named = command.paragraphs?.map((position) => state.doc.nodeAt(position)?.attrs["paraId"]);
        const targets = named === undefined ? paragraphs : paragraphs.filter(({ paraId }) => named.includes(paraId));
        const positions = paragraphPositions(projection, targets);
        if (positions.isErr())
          return positions;
        const removed = numberingRemoval(session);
        const before = intents.length;
        let deepest = false;
        for (const paragraph of targets) {
          const numPr = effectiveNumbering(paragraph);
          if (numPr?.kind !== "reference")
            continue;
          const at = {
            story,
            blockId: paragraph.paraId ?? "",
            offset: 0
          };
          const level = (numPr.ilvl ?? 0) + (command.direction === "increase" ? 1 : -1);
          if (level > 8) {
            deepest = true;
            continue;
          }
          intents.push({
            type: "formatParagraph",
            at,
            patch: {
              numPr: (() => {
                if (level < 0)
                  return removed(paragraph);
                if (paragraph.formatting?.numPr?.kind !== "reference" && paragraph.formatting?.numPrFromStyle?.kind === "reference")
                  return { kind: "levelOnly", ilvl: level };
                return paragraphNumberingReference({
                  numId: numPr.numId,
                  ilvl: level
                });
              })()
            }
          });
        }
        if (deepest && intents.length === before)
          return noChange("The list is already at its deepest level.");
        break;
      }
      case "restartNumbering":
      case "continueNumbering": {
        const positions = paragraphPositions(projection, paragraphs);
        if (positions.isErr())
          return positions;
        const source = paragraphs.at(0);
        const numPr = effectiveNumbering(source);
        const definitions = readModel(session.document).package.numbering;
        if (source === undefined || numPr?.kind !== "reference" || definitions === undefined)
          return noChange("Numbering changes require a list paragraph.");
        const { container, index } = positions.value.at(0) ?? panic("Missing paragraph position");
        const affected = container.slice(index).filter((item) => {
          if (item.type !== "paragraph")
            return false;
          const effective = effectiveNumbering(item);
          return effective?.kind === "reference" && effective.numId === numPr.numId;
        });
        let targetId;
        let target;
        if (command.type === "continueNumbering") {
          const map = getCachedNumberingMap(definitions);
          const bullet = numberingLevelUsesBulletMarker(map.getLevel(numPr.numId, numPr.ilvl ?? 0));
          const earlier = container.slice(0, index).findLast((item) => {
            if (item.type !== "paragraph")
              return false;
            const effective = effectiveNumbering(item);
            return effective?.kind === "reference" && effective.numId !== numPr.numId && numberingLevelUsesBulletMarker(map.getLevel(effective.numId, effective.ilvl ?? 0)) === bullet;
          });
          const earlierNumbering = earlier?.type === "paragraph" ? effectiveNumbering(earlier) : undefined;
          if (earlierNumbering?.kind !== "reference")
            return noChange("There is no preceding compatible list.");
          targetId = earlierNumbering.numId;
          target = { type: "existing", numId: targetId };
        } else {
          const start = command.start ?? 1;
          if (!Number.isSafeInteger(start) || start < 0)
            return refuse("The numbering start must be a non-negative integer.", CANONICAL_CONDITION.invalidRequest);
          const original = definitions.nums.find((num) => num.numId === numPr.numId);
          if (original === undefined)
            return refuse("The numbering instance does not exist.", CANONICAL_CONDITION.invalidRequest);
          targetId = maxOf(definitions.nums.map((num) => num.numId), 0) + 1;
          const level = numPr.ilvl ?? 0;
          target = {
            type: "new",
            num: {
              ...original,
              numId: targetId,
              levelOverrides: [
                ...(original.levelOverrides ?? []).filter(({ ilvl }) => ilvl !== level),
                {
                  ...original.levelOverrides?.find(({ ilvl }) => ilvl === level),
                  ilvl: level,
                  startOverride: start
                }
              ]
            }
          };
        }
        intents.push({
          type: "setList",
          target,
          items: affected.map((paragraph) => {
            const effective = effectiveNumbering(paragraph);
            return {
              at: {
                story,
                blockId: paragraph.paraId ?? "",
                offset: 0
              },
              ilvl: effective?.kind === "reference" ? effective.ilvl ?? 0 : 0
            };
          })
        });
        break;
      }
      default: {
        const unreachable = command;
        return unreachable;
      }
    }
  }
  return session.prepareIntents(state, { intents });
};
var prepareCanonicalStructure = (session, state, story, type) => {
  if (type === "pageBreak" && story !== OP_STORIES.MAIN)
    return Result.err(new CanonicalSessionError({
      ground: { condition: CANONICAL_CONDITION.invalidRequest },
      message: "A page break goes in the main story.",
      reason: "refused"
    }));
  if (state.selection instanceof CellSelection && (type === "split" || type === "tab" || type === "lineBreak" || type === "pageBreak"))
    return session.prepareCellSelectionStructure(state, (at) => type === "split" ? {
      type: "replaceFragment",
      from: at,
      to: at,
      paragraphs: [
        { type: "paragraph", content: [] },
        { type: "paragraph", content: [] }
      ],
      openStart: 1,
      openEnd: 1
    } : {
      type: "insertAtom",
      from: at,
      to: at,
      atom: type === "tab" ? { type: "tab" } : {
        type: "break",
        breakType: type === "pageBreak" ? "page" : "textWrapping"
      }
    }, { story });
  const projected = session.projectStory(story);
  if (projected.isErr())
    return projected;
  const projection = projected.value;
  const selection = projection.selectionAt(state);
  if (selection.isErr())
    return selection;
  const paragraph = projection.paragraph(selection.value.head.blockId)?.source;
  switch (type) {
    case "split":
      return isCanonicalListParagraph(paragraph) && state.selection.$from.parent.content.size === 0 ? prepareCanonicalCommands(session, state, [{ type: "removeList" }], story) : session.prepareSplit(state, story);
    case "joinBackward":
      if (isCanonicalListParagraph(paragraph))
        return prepareCanonicalCommands(session, state, [{ type: "removeList" }], story);
      if ((paragraph?.formatting?.indentLeft ?? 0) > 0 || (paragraph?.formatting?.indentFirstLine ?? 0) > 0)
        return session.prepareIntent(state, {
          type: "formatParagraph",
          at: selection.value.head,
          patch: {
            indentLeft: null,
            indentFirstLine: null,
            hangingIndent: null
          }
        });
      return session.prepareJoin(state, "backward", story);
    case "joinForward":
      return session.prepareJoin(state, "forward", story);
    case "indent":
    case "outdent": {
      const direction = type === "indent" ? "increase" : "decrease";
      const action = tabKeyAction(state, direction);
      return prepareCanonicalCommands(session, state, [
        {
          type: "changeListLevel",
          direction,
          ...action.kind === "list" ? { paragraphs: action.positions } : {}
        }
      ], story);
    }
    case "indentParagraphs":
    case "outdentParagraphs": {
      const intents = tabIndentIntents(state, type === "indentParagraphs" ? "increase" : "decrease");
      return intents === undefined ? noChange("Indenting by Tab requires a selection over paragraphs or a paragraph start.") : prepareCanonicalCommands(session, state, intents, story);
    }
    case "tab":
    case "lineBreak":
    case "pageBreak": {
      const from = projection.addressAt(state.selection.from);
      if (from.isErr())
        return from;
      const to = projection.addressAt(state.selection.to);
      if (to.isErr())
        return to;
      return session.prepareIntent(state, {
        type: "insertAtom",
        from: from.value,
        to: to.value,
        atom: type === "tab" ? { type: "tab" } : {
          type: "break",
          breakType: type === "pageBreak" ? "page" : "textWrapping"
        }
      });
    }
    default: {
      const unreachable = type;
      return unreachable;
    }
  }
};
var prepareCanonicalAutoformat = (session, state, typed) => {
  if (typed.text !== " " || typed.from !== typed.to)
    return;
  if (!state.selection.empty)
    return;
  const at = session.projection.addressAt(state.selection.head);
  if (at.isErr())
    return;
  const document = readModel(session.document);
  const logical = editorPositionAtPhysicalPosition(document, at.value);
  const address = session.projection.paragraph(logical.blockId);
  if (address === undefined || effectiveNumbering(address.source)?.kind === "reference")
    return;
  const group = editorParagraphGroups(document, logical.story).find(({ blockId }) => blockId === logical.blockId);
  if (group === undefined)
    panic("Autoformat lost its logical paragraph");
  const source = address.source;
  const prefix = group.text.slice(0, logical.offset);
  const requests = listRequestsForMarker(prefix);
  const heading = /^(?<hashes>#{1,6}) $/u.exec(prefix)?.groups?.["hashes"];
  if (requests === null && heading === undefined)
    return;
  const start = physicalPositionAtEditorOffset(document, {
    ...logical,
    offset: 0
  });
  const request = requests?.at(0);
  const styleId = `Heading${heading?.length ?? 1}`;
  if (request === undefined && !session.hasStyle(styleId))
    return;
  let paragraphIntent;
  if (request === undefined) {
    paragraphIntent = {
      type: "formatParagraph",
      at: start,
      patch: { styleId }
    };
  } else {
    const positions = paragraphPositions(session.projection, [source]);
    if (positions.isErr())
      return;
    paragraphIntent = numberingIntent(session, positions.value, request);
  }
  return session.prepareIntents(state, {
    intents: [
      { type: "replaceText", from: start, to: at.value, text: "" },
      paragraphIntent
    ]
  });
};
export {
  isCanonicalListParagraph,
  prepareCanonicalAutoformat,
  prepareCanonicalCommands,
  prepareCanonicalStructure
};
