// src/prosemirror/sectionMarkEdits.ts
import { Mapping, ReplaceStep } from "prosemirror-transform";
import { sectionPropertiesOf } from "./sectionCarrier.js";
var isParagraph = (node) => node.type.name === "paragraph";
var sectionMarkEditsOf = (transactions, finalDoc) => {
  const deletedMarks = new Set;
  const carriers = [];
  const replacements = [];
  const mapping = new Mapping;
  for (const transaction of transactions) {
    for (const [index, step] of transaction.steps.entries()) {
      const doc = transaction.docs[index];
      if (step instanceof ReplaceStep && doc) {
        replacements.push({ step, doc, mapIndex: mapping.maps.length });
      }
      const map = transaction.mapping.maps[index];
      if (map)
        mapping.appendMap(map);
    }
  }
  for (const { step, doc, mapIndex } of replacements) {
    const { from, to } = step;
    if (from === to) {
      const after = mapping.slice(mapIndex);
      const $left = finalDoc.resolve(after.map(from, -1));
      const $right = finalDoc.resolve(after.map(from, 1));
      if (!isParagraph($left.parent) || !isParagraph($right.parent) || $left.start() === $right.start()) {
        continue;
      }
      const $split = doc.resolve(from);
      const record = isParagraph($split.parent) ? sectionPropertiesOf($split.parent) : null;
      if (record !== null && sectionPropertiesOf($left.parent) === record) {
        carriers.push({ position: $left.before(), record: null });
        const split = step.apply(doc).doc;
        const $trailing = split?.resolve(step.getMap().map(from, 1));
        if ($trailing && isParagraph($trailing.parent) && sectionPropertiesOf($trailing.parent) !== record && sectionPropertiesOf($right.parent) === null) {
          carriers.push({ position: $right.before(), record });
        }
      }
      continue;
    }
    doc.nodesBetween(from, to, (node, position) => {
      if (!isParagraph(node))
        return true;
      const record = sectionPropertiesOf(node);
      const markFrom = position + node.nodeSize - 1;
      if (record && markFrom >= from && markFrom + 1 <= to)
        deletedMarks.add(record);
      return false;
    });
    const $from = doc.resolve(from);
    const $to = doc.resolve(to);
    if (!isParagraph($from.parent) || !isParagraph($to.parent) || $from.start() === $to.start()) {
      continue;
    }
    const leftRecord = sectionPropertiesOf($from.parent);
    const rightRecord = sectionPropertiesOf($to.parent);
    if (leftRecord === null && rightRecord === null)
      continue;
    const after = mapping.slice(mapIndex);
    const left = after.mapResult(from, -1);
    const right = after.mapResult(to, 1);
    if (right.deleted)
      continue;
    const $right = finalDoc.resolve(right.pos);
    if (!isParagraph($right.parent))
      continue;
    carriers.push({ position: $right.before(), record: rightRecord });
    if (left.deleted)
      continue;
    const $left = finalDoc.resolve(left.pos);
    if (isParagraph($left.parent) && $left.start() !== $right.start()) {
      carriers.push({ position: $left.before(), record: null });
    }
  }
  return { deletedMarks, carriers };
};
export {
  sectionMarkEditsOf
};
