// src/utils/tablePlacement.ts
var resolveTablePlacementAlignment = (placement, rightToLeft) => {
  switch (placement) {
    case "center":
      return "center";
    case "left":
    case "start":
      return rightToLeft ? "right" : "left";
    case "right":
    case "end":
      return rightToLeft ? "left" : "right";
    default:
      return placement;
  }
};
export {
  resolveTablePlacementAlignment
};
