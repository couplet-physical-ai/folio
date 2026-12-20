// src/fields/paintedFieldText.ts
import { evaluateFieldInstruction } from "./evaluateField.js";
import { DEFAULT_FIELD_CLOCK } from "./fieldClock.js";
var LAID_OUT_PAGE = /* @__PURE__ */ Symbol("laidOutPage");
var layoutPageFieldContext = ({
  page,
  totalPages,
  sectionPageCounts,
  runningStyleReferences
}) => {
  const sectionPages = sectionPageCounts.get(page.sectionIndex ?? 0);
  return {
    [LAID_OUT_PAGE]: true,
    pageNumber: page.logicalNumber,
    ...page.logicalNumberFormat === undefined ? {} : { pageNumberFormat: page.logicalNumberFormat },
    totalPages,
    ...sectionPages === undefined ? {} : { sectionPages },
    ...runningStyleReferences === undefined ? {} : {
      runningStyle: {
        page: page.number,
        references: runningStyleReferences
      }
    }
  };
};
var pageFieldsOf = ({
  pageNumber,
  pageNumberFormat,
  totalPages,
  sectionPages,
  runningStyle
}) => ({
  [LAID_OUT_PAGE]: true,
  pageNumber,
  ...pageNumberFormat === undefined ? {} : { pageNumberFormat },
  totalPages,
  ...sectionPages === undefined ? {} : { sectionPages },
  ...runningStyle === undefined ? {} : { runningStyle }
});
var lineFieldText = (block, line) => {
  const fields = new Map;
  for (const [runIndex, text] of line.fieldText ?? []) {
    const run = block.runs[runIndex];
    if (run?.kind === "field") {
      fields.set(run, text);
    }
  }
  return fields;
};
var NO_BOOKMARK_PAGES = new Map;
var NO_BOOKMARK_TEXT = new Map;
var NO_SEQ_VALUES = new Map;
var paintedFieldText = (run, fields, page) => {
  const measured = fields?.get(run);
  if (measured === undefined) {
    return run.fallback ?? "";
  }
  switch (measured.type) {
    case "fixed":
      return measured.text;
    case "perPage":
      return evaluateFieldInstruction(run.instruction || run.fieldType, {
        pageNumber: page.pageNumber,
        ...page.pageNumberFormat === undefined ? {} : { pageNumberFormat: page.pageNumberFormat },
        totalPages: page.totalPages,
        ...page.sectionPages === undefined ? {} : { sectionPages: page.sectionPages },
        ...page.runningStyle === undefined ? {} : { runningStyle: page.runningStyle },
        bookmarkPages: NO_BOOKMARK_PAGES,
        bookmarkText: NO_BOOKMARK_TEXT,
        seqValues: NO_SEQ_VALUES,
        clock: DEFAULT_FIELD_CLOCK
      }, {
        fallback: run.fallback ?? "",
        ...run.pmStart === undefined ? {} : { instanceId: run.pmStart },
        ...run.formula === undefined ? {} : { formula: run.formula }
      });
  }
};
export {
  layoutPageFieldContext,
  lineFieldText,
  pageFieldsOf,
  paintedFieldText
};
