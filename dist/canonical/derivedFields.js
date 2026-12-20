// src/canonical/derivedFields.ts
import { panic } from "better-result";
import {
  DOCUMENT_OP_TYPES,
  OP_STORIES,
  paragraphsThroughTextBoxes
} from "@stll/docx-core/ops";
import { parseFieldType } from "../docx/fieldParser.js";
import { withInlineContentRewritten } from "../docx/paragraphTraversal.js";
var isField = (item) => item.type === "simpleField" || item.type === "complexField";
var isRemoval = (item) => item.type === "deletion" || item.type === "moveFrom";
var runsText = (content) => content.map(itemText).join("");
var itemText = (item) => {
  if (item.type === "run")
    return item.content.map((child) => child.type === "text" ? child.text : "").join("");
  if (isRemoval(item))
    return "";
  const texts = [];
  withInlineContentRewritten(item, (children) => {
    texts.push(runsText(children));
    return children;
  });
  return texts.join("");
};
var displayTextOf = (field) => field.type === "simpleField" ? runsText(field.content) : runsText(field.fieldResult);
var resultRun = (field, text) => {
  const first = (field.type === "simpleField" ? field.content : field.fieldResult).find((item) => item.type === "run");
  return {
    type: "run",
    ...first?.formatting === undefined ? {} : { formatting: first.formatting },
    content: [{ type: "text", text }]
  };
};
var withDisplayText = (field, text) => field.type === "simpleField" ? { ...field, content: [resultRun(field, text)] } : { ...field, fieldResult: [resultRun(field, text)] };
var mapOwnedFields = (content, owns, replace, removed = false) => {
  let changed = false;
  const mapped = content.map((item) => {
    if (isField(item) && owns(item.instruction)) {
      const next = replace(item, removed);
      if (next !== item)
        changed = true;
      return next;
    }
    const next = withInlineContentRewritten(item, (children) => mapOwnedFields(children, owns, replace, removed || isRemoval(item)));
    if (next !== item)
      changed = true;
    return next;
  });
  return changed ? mapped : content;
};
var derivedFieldOps = (document, { owns, displayTexts }) => {
  const paragraphs = paragraphsThroughTextBoxes(document, OP_STORIES.MAIN).map(({ paragraph }) => paragraph);
  const instructions = [];
  for (const paragraph of paragraphs)
    mapOwnedFields(paragraph.content, owns, (field, removed) => {
      if (!removed)
        instructions.push(field.instruction);
      return field;
    });
  if (instructions.length === 0)
    return [];
  const texts = displayTexts(instructions);
  if (texts.length !== instructions.length)
    panic(`derivedFields.displayTexts returned ${texts.length} texts for ${instructions.length} fields.`);
  const pending = texts.values();
  const assign = (field, removed) => {
    if (removed)
      return field;
    const text = pending.next();
    if (text.done === true)
      return panic("A derived field text is missing.");
    return displayTextOf(field) === text.value ? field : withDisplayText(field, text.value);
  };
  const ops = [];
  for (const paragraph of paragraphs) {
    const content = mapOwnedFields(paragraph.content, owns, assign);
    if (content === paragraph.content)
      continue;
    if (paragraph.paraId === undefined)
      panic("A canonical paragraph holding a field has no paraId.");
    ops.push({
      type: DOCUMENT_OP_TYPES.REPLACE_INLINE,
      story: OP_STORIES.MAIN,
      blockId: paragraph.paraId,
      expected: paragraph.content,
      content
    });
  }
  return ops;
};
var fieldInsertionParagraph = ({
  instruction,
  displayText,
  locked
}) => ({
  type: "paragraph",
  content: [
    {
      type: "simpleField",
      instruction,
      fieldType: parseFieldType(instruction),
      content: [
        { type: "run", content: [{ type: "text", text: displayText }] }
      ],
      ...locked === undefined ? {} : { fldLock: locked }
    }
  ]
});
export {
  derivedFieldOps,
  fieldInsertionParagraph
};
