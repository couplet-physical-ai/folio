// src/docx/createDocx.ts
async function createDocx(document, properties) {
  const writer = await import("./rezip.js");
  return writer.createDocx(document, properties);
}
export {
  createDocx
};
