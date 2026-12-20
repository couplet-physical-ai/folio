// src/docx/server/templatePlan/types.ts
import { TaggedError } from "better-result";
var TEMPLATE_PLAN_ERROR_CODES = Object.freeze([
  "archive-unreadable",
  "part-missing",
  "xml-unreadable",
  "plan-invalid",
  "sha-mismatch",
  "unknown-block",
  "hash-mismatch",
  "block-unplaced",
  "block-placed-twice",
  "strip-label-mismatch",
  "label-not-writable",
  "merge-invalid",
  "reference-span-invalid",
  "reference-target-unplaced",
  "highlight-span-invalid",
  "numbering-unknown",
  "style-unknown",
  "tracked-changes",
  "unsupported-content",
  "verification-failed"
]);
var TemplatePlanErrorBase = TaggedError("TemplatePlanError");

class TemplatePlanError extends TemplatePlanErrorBase {
}
export {
  TEMPLATE_PLAN_ERROR_CODES,
  TemplatePlanError
};
