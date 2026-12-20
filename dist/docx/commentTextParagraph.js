// src/docx/commentTextParagraph.ts
var commentTextParagraph = (text) => ({
  type: "paragraph",
  content: [{ type: "run", formatting: {}, content: [{ type: "text", text }] }]
});
export {
  commentTextParagraph
};
