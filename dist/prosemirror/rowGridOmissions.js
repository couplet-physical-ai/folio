// src/prosemirror/rowGridOmissions.ts
var rowGridOmissions = (row, statedAfter) => {
  let before = 0;
  let after = 0;
  row.forEach((cell) => {
    const colspan = Number(cell.attrs["colspan"]) || 1;
    if (cell.attrs["_omittedGridSlot"] === "before")
      before += colspan;
    if (cell.attrs["_omittedGridSlot"] === "after")
      after += colspan;
  });
  return { gridBefore: before, gridAfter: Math.min(statedAfter, after) };
};
export {
  rowGridOmissions
};
