// src/docx/documentGrid.ts
function resolveDocumentGridLinePitch(grid) {
  if (grid?.type === undefined || grid.type === "default") {
    return;
  }
  if (grid.linePitch === undefined || grid.linePitch <= 0) {
    return;
  }
  return grid.linePitch;
}
export {
  resolveDocumentGridLinePitch
};
