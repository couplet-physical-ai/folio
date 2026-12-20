// src/prosemirror/conversion/vMergeRowBorders.ts
var resolvedVMergeRowBordersByCell = new WeakMap;
var setResolvedVMergeRowBorders = (cellNode, rowBorders) => {
  resolvedVMergeRowBordersByCell.set(cellNode, rowBorders);
};
var getResolvedVMergeRowBorders = (cellNode) => resolvedVMergeRowBordersByCell.get(cellNode);
export {
  getResolvedVMergeRowBorders,
  setResolvedVMergeRowBorders
};
