// src/docx/serializer/groupTextBoxWriteBack.ts
import {
  groupTextContentFingerprint,
  replaceGroupTextBoxContent
} from "../drawingGroupChildren.js";
var forEachRun = (options) => {
  const { content, revision, onRun, onShown } = options;
  for (const item of content) {
    switch (item.type) {
      case "run":
        onRun(item, revision);
        break;
      case "hyperlink":
        forEachRun({ ...options, content: item.children });
        break;
      case "inlineSdt":
        forEachRun({ ...options, content: item.content });
        break;
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        forEachRun({
          ...options,
          content: item.content,
          revision: `${revision}/${item.type}:${item.info.id}`
        });
        break;
      case "simpleField":
      case "complexField":
      case "mathEquation":
      case "inlineWrapper":
      case "preservedInline":
        onShown();
        break;
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "commentReference":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        break;
      default:
        return item;
    }
  }
};
var takesBack = (group, { path, text }) => {
  const pathKey = path.join("/");
  const place = group.lifted.findIndex((lifted) => lifted.path.join("/") === pathKey);
  if (place < group.next || group.lifted[place]?.text !== text)
    return false;
  group.next = place + 1;
  return true;
};
var mapRuns = (content, mapRun) => content.map((item) => {
  switch (item.type) {
    case "run":
      return mapRun(item);
    case "hyperlink":
      return { ...item, children: mapRuns(item.children, mapRun) };
    case "inlineSdt":
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
      return { ...item, content: mapRuns(item.content, mapRun) };
    default:
      return item;
  }
});
var writeGroupTextBoxesBack = (paragraph, serializeTextBody) => {
  const absorbed = new Map;
  let behind;
  forEachRun({
    content: paragraph.content,
    revision: "",
    onRun: (run, revision) => {
      for (const content of run.content) {
        if (content.type === "drawing" && content.liftedTextBoxes !== undefined)
          behind = {
            drawing: content,
            revision,
            lifted: content.liftedTextBoxes,
            next: 0
          };
        else if (content.type !== "shape" || !content.shape.groupChild)
          behind = undefined;
        else if (behind?.revision === revision && takesBack(behind, content.shape.groupChild))
          absorbed.set(content, behind.drawing);
      }
    },
    onShown: () => {
      behind = undefined;
    }
  });
  if (absorbed.size === 0) {
    return paragraph.content;
  }
  const editsByDrawing = new Map;
  for (const [{ shape }, drawing] of absorbed) {
    const content = shape.textBody?.content ?? [];
    if (shape.groupChild === undefined || groupTextContentFingerprint(content) === shape.groupChild.content) {
      continue;
    }
    const edits = editsByDrawing.get(drawing) ?? [];
    edits.push({
      path: shape.groupChild.path,
      contentXml: serializeTextBody(content)
    });
    editsByDrawing.set(drawing, edits);
  }
  const rewritten = new Map;
  for (const [drawing, edits] of editsByDrawing) {
    const rawXml = drawing.rawXml === undefined ? undefined : replaceGroupTextBoxContent(drawing.rawXml, edits);
    if (rawXml !== undefined) {
      rewritten.set(drawing, { ...drawing, rawXml });
    }
  }
  const isAbsorbed = (content) => content.type === "shape" && absorbed.has(content);
  return mapRuns(paragraph.content, (run) => run.content.some((content) => isAbsorbed(content) || rewritten.has(content)) ? {
    ...run,
    content: run.content.filter((content) => !isAbsorbed(content)).map((content) => rewritten.get(content) ?? content)
  } : run);
};
export {
  writeGroupTextBoxesBack
};
