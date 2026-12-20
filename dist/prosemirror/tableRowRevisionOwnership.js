// src/prosemirror/tableRowRevisionOwnership.ts
var isTableRowRevisionCompanion = ({
  row,
  candidate
}) => candidate.id === row.id || row.author !== undefined && candidate.author === row.author && typeof row.date === "string" && row.date.length > 0 && candidate.date === row.date;
export {
  isTableRowRevisionCompanion
};
