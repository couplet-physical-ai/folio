// src/canonical/canonicalInsertedCommentRange.ts
import {
  DOCUMENT_OP_TYPES,
  formatParaId,
  locateParagraphThroughTextBoxes,
  paragraphIdsIn as modelParagraphIdsIn,
  paragraphsThroughTextBoxes
} from "@stll/docx-core/ops";
var paragraphIdsInInsertionOrder = (ops) => {
  const [op] = ops;
  if (ops.length !== 1 || op?.type !== DOCUMENT_OP_TYPES.INSERT_BLOCKS || op.at.type !== "before" && op.at.type !== "after" || op.move === true)
    return;
  const ids = [];
  for (const { paraId } of op.blocks) {
    if (paraId === undefined)
      return;
    const id = Number.parseInt(paraId, 16);
    if (!Number.isSafeInteger(id) || formatParaId(id) !== paraId)
      return;
    ids.push(id);
  }
  if (modelParagraphIdsIn(op.blocks).length !== ids.length)
    return;
  return ids;
};
var plainInsertedParagraphIds = (ops) => paragraphIdsInInsertionOrder(ops)?.sort((left, right) => left - right);
var insertedCommentRange = ({
  before,
  after,
  story,
  ops
}) => {
  const op = ops.at(0);
  if (op?.type === DOCUMENT_OP_TYPES.INSERT_BLOCKS && op.story === story && paragraphIdsInInsertionOrder(ops) !== undefined) {
    const firstId = op.blocks.at(0)?.paraId;
    const first = firstId === undefined ? undefined : locateParagraphThroughTextBoxes(after, story, firstId);
    if (first !== undefined) {
      const inserted = op.blocks;
      const last = first.blocks[first.index + inserted.length - 1];
      if (last?.type === "paragraph" && inserted.every(({ paraId }, offset) => {
        const actual = first.blocks[first.index + offset];
        return actual?.type === "paragraph" && actual.paraId === paraId;
      }))
        return { firstAdded: first.paragraph, lastAdded: last };
    }
  }
  const known = new Set(paragraphsThroughTextBoxes(before, story).map(({ paragraph }) => paragraph.paraId));
  const added = paragraphsThroughTextBoxes(after, story).filter(({ paragraph: { paraId } }) => paraId !== undefined && !known.has(paraId));
  return {
    firstAdded: added.at(0)?.paragraph,
    lastAdded: added.at(-1)?.paragraph
  };
};
export {
  insertedCommentRange,
  plainInsertedParagraphIds
};
