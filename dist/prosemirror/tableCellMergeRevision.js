// src/prosemirror/tableCellMergeRevision.ts
var isRecord = (value) => typeof value === "object" && value !== null;
var isVerticalMergeRevisionValue = (value) => value === "continue" || value === "rest";
var getTableCellMergeChange = (value) => {
  if (!isRecord(value)) {
    return null;
  }
  const change = value["structuralChange"];
  if (!isRecord(change) || change["type"] !== "tableCellMerge") {
    return null;
  }
  const info = change["info"];
  if (!isRecord(info) || typeof info["id"] !== "number" || typeof info["author"] !== "string") {
    return null;
  }
  return {
    type: "tableCellMerge",
    info: {
      id: info["id"],
      author: info["author"],
      ...typeof info["date"] === "string" ? { date: info["date"] } : {}
    },
    ...isVerticalMergeRevisionValue(change["verticalMerge"]) ? { verticalMerge: change["verticalMerge"] } : {},
    ...isVerticalMergeRevisionValue(change["verticalMergeOriginal"]) ? { verticalMergeOriginal: change["verticalMergeOriginal"] } : {}
  };
};
export {
  getTableCellMergeChange
};
