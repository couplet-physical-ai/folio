// src/docx/sectionMarkNumbering.ts
var isEmptyRun = (run) => run.content.every((item) => item.type === "text" && item.text === "");
var holdsOnlySectionMark = (paragraph) => paragraph.sectionProperties !== undefined && paragraph.content.every((item) => {
  switch (item.type) {
    case "run":
      return isEmptyRun(item);
    case "hyperlink":
      return item.children.every((child) => child.type === "run" && isEmptyRun(child));
    default:
      return false;
  }
});
export {
  holdsOnlySectionMark
};
