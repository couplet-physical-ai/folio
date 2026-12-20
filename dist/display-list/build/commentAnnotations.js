// src/display-list/build/commentAnnotations.ts
import { getParagraphText } from "../../docx/paragraphParser.js";
var displayCommentsFrom = (comments) => {
  const inputs = [];
  for (const { id, author, content } of comments) {
    const paragraphs = [];
    for (const paragraph of content) {
      paragraphs.push(getParagraphText(paragraph));
    }
    inputs.push({ id, author, contents: paragraphs.join(`
`) });
  }
  return inputs;
};
export {
  displayCommentsFrom
};
