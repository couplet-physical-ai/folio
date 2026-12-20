// src/docx/fieldState.ts
import { parseOnOffAttribute } from "./xmlParser.js";
var parseFieldState = (element) => {
  const state = {};
  const fldLock = parseOnOffAttribute(element, "w", "fldLock");
  if (fldLock !== undefined) {
    state.fldLock = fldLock;
  }
  const dirty = parseOnOffAttribute(element, "w", "dirty");
  if (dirty !== undefined) {
    state.dirty = dirty;
  }
  return state;
};
var fieldStateOf = ({ fldLock, dirty }) => {
  const state = {};
  if (fldLock !== undefined) {
    state.fldLock = fldLock;
  }
  if (dirty !== undefined) {
    state.dirty = dirty;
  }
  return state;
};
var fieldStateAttributes = ({
  fldLock,
  dirty
}) => {
  const attrs = [];
  if (fldLock !== undefined) {
    attrs.push(`w:fldLock="${fldLock ? "1" : "0"}"`);
  }
  if (dirty !== undefined) {
    attrs.push(`w:dirty="${dirty ? "1" : "0"}"`);
  }
  return attrs;
};
export {
  fieldStateAttributes,
  fieldStateOf,
  parseFieldState
};
