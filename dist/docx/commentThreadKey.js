// src/docx/commentThreadKey.ts
var commentThreadParaId = (paragraphParaIds) => {
  let key;
  for (const paraId of paragraphParaIds) {
    if (paraId) {
      key = paraId;
    }
  }
  return key;
};
export {
  commentThreadParaId
};
