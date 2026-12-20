// src/utils/documentLoaderBehavior.ts
var getDocumentLoadSource = ({
  documentBuffer,
  initialDocument
}) => {
  if (documentBuffer) {
    return { type: "buffer", buffer: documentBuffer };
  }
  if (initialDocument) {
    return { type: "parsed-document", document: initialDocument };
  }
  return { type: "none" };
};
export {
  getDocumentLoadSource
};
