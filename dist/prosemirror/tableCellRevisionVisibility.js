// src/prosemirror/tableCellRevisionVisibility.ts
import { panic } from "better-result";
var isTableCellRetainedInReviewView = (kind, view) => {
  if (kind === undefined) {
    return true;
  }
  switch (kind) {
    case "merge":
      return true;
    case "ins":
      return view === "final";
    case "del":
      return view === "original";
    default: {
      const unreachable = kind;
      return panic("Unhandled table cell revision", { marker: unreachable });
    }
  }
};
export {
  isTableCellRetainedInReviewView
};
