// src/docx/tableLook.ts
var TABLE_LOOK_FLAGS = [
  "firstRow",
  "lastRow",
  "firstColumn",
  "lastColumn",
  "noHBand",
  "noVBand"
];
var TABLE_LOOK_BITS = {
  firstRow: 32,
  lastRow: 64,
  firstColumn: 128,
  lastColumn: 256,
  noHBand: 512,
  noVBand: 1024
};
var tableLookMask = (val) => {
  if (val === undefined) {
    return 0;
  }
  const bits = Number.parseInt(val, 16);
  return Number.isNaN(bits) ? 0 : bits;
};
var resolveTableLook = (look) => {
  const mask = tableLookMask(look?.val);
  const resolve = (flag) => look?.[flag] ?? (mask & TABLE_LOOK_BITS[flag]) !== 0;
  return {
    firstRow: resolve("firstRow"),
    lastRow: resolve("lastRow"),
    firstColumn: resolve("firstColumn"),
    lastColumn: resolve("lastColumn"),
    noHBand: resolve("noHBand"),
    noVBand: resolve("noVBand")
  };
};
var setTableLookFlags = ({
  look,
  flags
}) => ({
  ...look,
  ...flags
});
export {
  TABLE_LOOK_BITS,
  TABLE_LOOK_FLAGS,
  resolveTableLook,
  setTableLookFlags
};
