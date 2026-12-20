// src/types/block-id.ts
import { paraIdInRange } from "../docx/paraIdRangeNormalization.js";
import { isValidHexId } from "../utils/hexId.js";
var SEQUENTIAL_BLOCK_ID_PREFIX = "seq-";
var BLANK_BLOCK_ID_PREFIX = "blank-";
var SEQUENTIAL_BLOCK_ID_PADDING = 4;
var SEQUENTIAL_BLOCK_ID_PATTERN = /^seq-\d{4,}$/u;
var BLANK_BLOCK_ID_PATTERN = /^blank-\d{4,}$/u;
var formatWithPrefix = (prefix, index) => `${prefix}${String(index).padStart(SEQUENTIAL_BLOCK_ID_PADDING, "0")}`;
var formatSequentialBlockId = (index) => formatWithPrefix(SEQUENTIAL_BLOCK_ID_PREFIX, index);
var brand = (value) => value;
var isReservedShape = (paraId) => paraId.startsWith(SEQUENTIAL_BLOCK_ID_PREFIX) || paraId.startsWith(BLANK_BLOCK_ID_PREFIX);
var usableParaId = (paraId, taken) => paraId !== null && paraId.length > 0 && !taken.has(paraId) && !isReservedShape(paraId) ? paraId : null;
var deriveBlockId = ({
  paraId,
  index,
  taken
}) => {
  const usable = usableParaId(paraId, taken);
  if (usable !== null) {
    return brand(usable);
  }
  let candidate = index;
  let formatted = formatSequentialBlockId(candidate);
  while (taken.has(formatted)) {
    candidate += 1;
    formatted = formatSequentialBlockId(candidate);
  }
  return brand(formatted);
};
var deriveBlankBlockId = ({
  paraId,
  index,
  taken
}) => {
  const usable = usableParaId(paraId, taken);
  if (usable !== null) {
    return brand(usable);
  }
  let candidate = index;
  let formatted = formatWithPrefix(BLANK_BLOCK_ID_PREFIX, candidate);
  while (taken.has(formatted)) {
    candidate += 1;
    formatted = formatWithPrefix(BLANK_BLOCK_ID_PREFIX, candidate);
  }
  return brand(formatted);
};
var isSequentialFolioBlockId = (id) => SEQUENTIAL_BLOCK_ID_PATTERN.test(id);
var isBlankFolioBlockId = (id) => BLANK_BLOCK_ID_PATTERN.test(id);
var getFolioParaIdFromBlockId = (id) => isSequentialFolioBlockId(id) || isBlankFolioBlockId(id) ? null : id;
var currentFolioBlockId = (id) => {
  const paraId = getFolioParaIdFromBlockId(id);
  return paraId !== null && isValidHexId(paraId) ? paraIdInRange(paraId) : id;
};
var getSequentialFolioBlockIdIndex = (id) => {
  if (!SEQUENTIAL_BLOCK_ID_PATTERN.test(id)) {
    return null;
  }
  const index = Number(id.slice(SEQUENTIAL_BLOCK_ID_PREFIX.length));
  return Number.isInteger(index) && index > 0 ? index : null;
};
var isFolioBlockId = (value) => {
  if (typeof value !== "string" || value.length === 0) {
    return false;
  }
  if (value.startsWith(SEQUENTIAL_BLOCK_ID_PREFIX)) {
    return SEQUENTIAL_BLOCK_ID_PATTERN.test(value);
  }
  if (value.startsWith(BLANK_BLOCK_ID_PREFIX)) {
    return BLANK_BLOCK_ID_PATTERN.test(value);
  }
  return true;
};
export {
  currentFolioBlockId,
  deriveBlankBlockId,
  deriveBlockId,
  getFolioParaIdFromBlockId,
  getSequentialFolioBlockIdIndex,
  isBlankFolioBlockId,
  isFolioBlockId,
  isSequentialFolioBlockId
};
