// src/layout-engine/measure/measureWorkerProtocol.ts
function countCodePoints(text) {
  let count = 0;
  let i = 0;
  while (i < text.length) {
    const code = text.codePointAt(i);
    i += code !== undefined && code > 65535 ? 2 : 1;
    count += 1;
  }
  return count;
}
export {
  countCodePoints
};
