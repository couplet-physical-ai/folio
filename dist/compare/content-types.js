// src/compare/content-types.ts
var INHERITED_PARAGRAPH_NUMBERING = {
  kind: "inherit"
};
var sameFolioContentStatedNumbering = (left, right) => {
  if (left.kind !== right.kind)
    return false;
  switch (left.kind) {
    case "inherit":
    case "none":
      return true;
    case "levelOnly":
      return right.kind === "levelOnly" && left.ilvl === right.ilvl;
    case "reference":
      return right.kind === "reference" && left.numId === right.numId && left.ilvl === right.ilvl;
    default: {
      const unreachable = left;
      return unreachable;
    }
  }
};
export {
  INHERITED_PARAGRAPH_NUMBERING,
  sameFolioContentStatedNumbering
};
