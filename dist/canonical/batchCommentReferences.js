// src/canonical/batchCommentReferences.ts
import {
  commentReferenceOffsets,
  idKey,
  paragraphsThroughTextBoxes
} from "@stll/docx-core/ops";
var paragraphReferences = (document, story, blockId) => {
  const key = idKey(blockId);
  const paragraph = paragraphsThroughTextBoxes(document, story).find(({ paragraph: candidate }) => idKey(candidate.paraId ?? "") === key)?.paragraph;
  return paragraph === undefined ? [] : commentReferenceOffsets(paragraph);
};
var batchCommentReferenceShift = ({
  before,
  commented
}) => {
  if (before === commented)
    return (position) => position;
  const added = new Map;
  const addedIn = (story, blockId) => {
    const key = `${JSON.stringify(story)}\x00${idKey(blockId)}`;
    const known = added.get(key);
    if (known !== undefined)
      return known;
    const kept = new Set(paragraphReferences(before, story, blockId).map(({ id }) => id));
    const offsets = [];
    for (const { id, offset } of paragraphReferences(commented, story, blockId))
      if (!kept.has(id))
        offsets.push(offset - offsets.length);
    added.set(key, offsets);
    return offsets;
  };
  return (position) => {
    const offsets = addedIn(position.story, position.blockId);
    let shift = 0;
    for (const offset of offsets)
      if (offset <= position.offset)
        shift++;
    return shift === 0 ? position : { ...position, offset: position.offset + shift };
  };
};
var mapIntentPositions = (intent, map) => {
  switch (intent.type) {
    case "replaceText":
      return {
        ...intent,
        from: map(intent.from),
        to: map(intent.to),
        ...intent.formattingSources === undefined ? {} : {
          formattingSources: intent.formattingSources.map((source) => ({
            ...source,
            at: map(source.at)
          }))
        }
      };
    case "formatRun":
    case "insertAtom":
    case "replaceFragment":
    case "pasteBlocks":
    case "setHyperlink":
    case "removeHyperlink":
    case "insertHyperlink":
      return { ...intent, from: map(intent.from), to: map(intent.to) };
    case "moveFragment":
    case "moveBlocks":
      return {
        ...intent,
        from: map(intent.from),
        to: map(intent.to),
        target: map(intent.target)
      };
    case "splitParagraph":
      return {
        ...intent,
        at: map(intent.at),
        ...intent.to === undefined ? {} : { to: map(intent.to) }
      };
    case "formatParagraph":
    case "generateTOC":
      return { ...intent, at: map(intent.at) };
    case "setList":
      return {
        ...intent,
        items: intent.items.map((item) => ({ ...item, at: map(item.at) }))
      };
    case "table":
    case "tableRow":
    case "tableBlock":
    case "insertParagraphs":
    case "deleteParagraphs":
    case "joinParagraphs":
      return intent;
    default: {
      const unreachable = intent;
      return unreachable;
    }
  }
};
export {
  batchCommentReferenceShift,
  mapIntentPositions
};
