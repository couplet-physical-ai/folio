// src/layout-bridge/convert/endnoteLayout.ts
import { panic } from "better-result";
import { formatOoxmlCounter } from "../../docx/ooxmlCounterFormatter.js";
import { calculateColumnWidths } from "../../layout-engine/paginator.js";
import { resolveEffectiveParagraphSpacingTree } from "../../layout-engine/paragraphSpacing.js";
import {
  stripFlowBlockPmAnchors
} from "../../layout-engine/types.js";
import {
  getMargins,
  getPageSize
} from "../../paged-layout/sectionGeometry.js";
import { getColumns } from "../sectionColumns.js";
import {
  collectEndnoteRefs,
  computeNoteDisplayNumbers,
  convertFootnoteToContent,
  convertNoteStoryToFlowBlocks,
  measureNoteStory
} from "./footnoteLayout.js";
function resolveEndnoteNumbering({
  blocks,
  endnotes,
  sections,
  defaults
}) {
  const displayTexts = new Map;
  if (!endnotes?.length) {
    return { displayNumbers: new Map, displayTexts };
  }
  const referenceSections = firstReferenceSections(blocks);
  const displayNumbers = computeNoteDisplayNumbers(endnotes, [
    ...referenceSections.keys()
  ]);
  let activeSection;
  let nextNumber = 1;
  for (const noteId of displayNumbers.keys()) {
    const section = referenceSections.get(noteId) ?? panic("Missing endnote reference section");
    const properties = sections[section]?.endnotePr;
    const start = properties?.numStart ?? defaults?.numStart ?? 1;
    const restart = properties?.numRestart ?? defaults?.numRestart;
    if (activeSection === undefined || section !== activeSection && restart === "eachSect") {
      nextNumber = start;
    }
    activeSection = section;
    displayNumbers.set(noteId, nextNumber);
    displayTexts.set(noteId, formatOoxmlCounter(nextNumber, properties?.numFmt ?? defaults?.numFmt ?? "lowerRoman"));
    nextNumber += 1;
  }
  return { displayNumbers, displayTexts };
}
var SEPARATOR_STORY = [
  {
    type: "paragraph",
    formatting: { spaceAfter: 0, lineSpacing: 240, lineSpacingRule: "auto" },
    content: []
  }
];
function prepareEndnoteAreas(input) {
  const notesById = new Map;
  for (const note of input.endnotes ?? []) {
    if (note.noteType === "normal") {
      notesById.set(note.id, note);
    }
  }
  if (notesById.size === 0 || input.displayNumbers.size === 0) {
    return;
  }
  const finalSection = countSectionBreaks(input.blocks);
  const referenceSection = firstReferenceSections(input.blocks);
  const notesBySection = new Map;
  for (const noteId of input.displayNumbers.keys()) {
    if (!notesById.has(noteId)) {
      continue;
    }
    const section = input.position === "sectEnd" ? collectingSection(referenceSection.get(noteId) ?? finalSection, finalSection, input) : finalSection;
    const noteIds = notesBySection.get(section) ?? [];
    noteIds.push(noteId);
    notesBySection.set(section, noteIds);
  }
  const separatorBlockIds = new Map;
  const noteStoryByBlockId = new Map;
  const areas = [];
  for (const [section, noteIds] of [...notesBySection].sort(([left], [right]) => left - right)) {
    const width = endnoteAreaWidth(section === finalSection ? input.sections.at(-1) : input.sections[section], input.gutterSettings);
    const areaKey = `endnote-area-${String(section)}`;
    const separatorId = `${areaKey}-separator`;
    const blocks = separatorStoryBlocks(separatorId, input.separatorStories.separator, input.options);
    for (const block of blocks) {
      if (block.kind === "paragraph") {
        block.attrs = { ...block.attrs, keepNext: true };
      }
    }
    const measures = measureNoteStory(blocks, width, input.options, undefined);
    separatorBlockIds.set(separatorId, "separator");
    for (const noteId of noteIds) {
      const note = notesById.get(noteId);
      const content = convertFootnoteToContent(note, input.displayNumbers.get(noteId) ?? 0, width, {
        ...input.options,
        displayText: input.displayTexts.get(noteId) ?? String(noteId)
      });
      for (const [index, block] of content.blocks.entries()) {
        const id = `endnote-${String(noteId)}-${String(index)}`;
        blocks.push(withId(stripFlowBlockPmAnchors(block), id));
        measures.push(content.measures[index]);
        noteStoryByBlockId.set(id, { kind: "endnote", noteId });
      }
    }
    areas.push({
      beforeSectionBreak: section === finalSection ? null : section,
      blocks: resolveEffectiveParagraphSpacingTree(blocks),
      measures
    });
  }
  const continuationSeparator = continuationSeparatorParagraph("endnote-continuation-separator", input.separatorStories.continuationSeparator, endnoteAreaWidth(input.sections.at(-1), input.gutterSettings), input.options);
  separatorBlockIds.set(String(continuationSeparator.block.id), "continuationSeparator");
  return {
    areas,
    noteAreas: { separatorBlockIds, noteStoryByBlockId, continuationSeparator },
    noteStoryByBlockId
  };
}
function spliceEndnoteAreas(blocks, measures, prepared) {
  if (prepared === undefined || prepared.areas.length === 0) {
    return { blocks, measures };
  }
  const areasByBreak = new Map;
  let documentEndArea;
  for (const area of prepared.areas) {
    if (area.beforeSectionBreak === null) {
      documentEndArea = area;
    } else {
      areasByBreak.set(area.beforeSectionBreak, area);
    }
  }
  const splicedBlocks = [];
  const splicedMeasures = [];
  let sectionBreakIndex = 0;
  for (const [index, block] of blocks.entries()) {
    if (block.kind === "sectionBreak") {
      const area = areasByBreak.get(sectionBreakIndex);
      if (area !== undefined) {
        splicedBlocks.push(...area.blocks);
        splicedMeasures.push(...area.measures);
      }
      sectionBreakIndex += 1;
    }
    splicedBlocks.push(block);
    splicedMeasures.push(measures[index]);
  }
  if (documentEndArea !== undefined) {
    splicedBlocks.push(...documentEndArea.blocks);
    splicedMeasures.push(...documentEndArea.measures);
  }
  return { blocks: splicedBlocks, measures: splicedMeasures };
}
function trailingEndnoteIds(endnotes, position) {
  if (position !== "docEnd") {
    return new Set;
  }
  return new Set((endnotes ?? []).flatMap((note) => note.noteType === "normal" ? [note.id] : []));
}
function resolveEndnotePosition(settingsPosition, finalSection) {
  return settingsPosition ?? finalSection?.endnotePr?.position ?? "docEnd";
}
function endnoteAreaWidth(section, gutterSettings) {
  const pageSize = getPageSize(section);
  const margins = getMargins(section, gutterSettings);
  const [firstColumn] = calculateColumnWidths(pageSize.w, margins.left, margins.right, getColumns(section) ?? { count: 1, gap: 0 });
  return firstColumn ?? pageSize.w - margins.left - margins.right;
}
function countSectionBreaks(blocks) {
  let count = 0;
  for (const block of blocks) {
    if (block.kind === "sectionBreak") {
      count += 1;
    }
  }
  return count;
}
function firstReferenceSections(blocks) {
  const sections = new Map;
  let section = 0;
  for (const block of blocks) {
    if (block.kind === "sectionBreak") {
      section += 1;
      continue;
    }
    for (const { endnoteId } of collectEndnoteRefs([block])) {
      if (!sections.has(endnoteId)) {
        sections.set(endnoteId, section);
      }
    }
  }
  return sections;
}
function collectingSection(section, finalSection, input) {
  let target = section;
  while (target < finalSection && input.sections[target]?.noEndnote === true) {
    target += 1;
  }
  return target;
}
function separatorStoryBlocks(id, story, options) {
  const converted = convertNoteStoryToFlowBlocks(story?.content ?? SEPARATOR_STORY, options).flowBlocks.map((block) => stripFlowBlockPmAnchors(block));
  const [first, ...rest] = converted;
  if (first?.kind !== "paragraph") {
    return story === undefined ? [{ kind: "paragraph", id, runs: [{ kind: "text", text: "" }] }] : separatorStoryBlocks(id, undefined, options);
  }
  return [
    { ...first, id },
    ...rest.map((block, index) => withId(block, `${id}-${String(index + 1)}`))
  ];
}
function continuationSeparatorParagraph(id, story, width, options) {
  const [block] = separatorStoryBlocks(id, story, options);
  const [measure] = measureNoteStory([block], width, options, undefined);
  if (measure?.kind !== "paragraph") {
    panic("An endnote separator paragraph must measure as a paragraph");
  }
  return { block, measure };
}
function withId(block, id) {
  return { ...block, id };
}
export {
  endnoteAreaWidth,
  prepareEndnoteAreas,
  resolveEndnoteNumbering,
  resolveEndnotePosition,
  spliceEndnoteAreas,
  trailingEndnoteIds
};
