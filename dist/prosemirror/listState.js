// src/prosemirror/listState.ts
import { panic } from "better-result";
import {
  resolveParagraphNumbering
} from "@stll/docx-core/model";
import { isBulletLevel } from "../docx/numberingParser.js";
var NO_LIST_STATE = { type: "none" };
var isInListState = (state) => state !== undefined && state.type !== "none";
var listStateLevel = (state) => isInListState(state) ? state.level : 0;
var resolveListState = (numbering, numPr) => {
  if (numPr === undefined) {
    return NO_LIST_STATE;
  }
  const resolved = resolveParagraphNumbering(numPr);
  if (resolved.kind === "none") {
    return NO_LIST_STATE;
  }
  const { numId, ilvl: level } = resolved;
  const definition = numbering?.getLevel(numId, level) ?? null;
  const type = definition !== null && isBulletLevel(definition) ? "bullet" : "numbered";
  return { type, level, numId };
};
var sameListState = (left, right) => {
  if (left === undefined || right === undefined) {
    return left === right;
  }
  switch (left.type) {
    case "none":
      return right.type === left.type;
    case "bullet":
    case "numbered":
      return left.type === right.type && left.level === right.level && left.numId === right.numId;
    default: {
      const unhandled = left;
      return panic(`Unhandled list state ${JSON.stringify(unhandled)}`);
    }
  }
};
export {
  NO_LIST_STATE,
  isInListState,
  listStateLevel,
  resolveListState,
  sameListState
};
