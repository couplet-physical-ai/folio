// src/compare/types.ts
import { TaggedError } from "better-result";
import { XmlResourceLimitError } from "@stll/docx-core/xml/limits";
import { DocxArchiveError } from "../docx/server/boundedArchive.js";
import { DocxSecurityError } from "../docx/unzip.js";
var CompareDocxFinalParagraphMarkErrorBase = TaggedError("CompareDocxFinalParagraphMarkError");
var CompareDocxOperationLimitErrorBase = TaggedError("CompareDocxOperationLimitError");
var CompareDocxRoundTripErrorBase = TaggedError("CompareDocxRoundTripError");
var CompareDocxApplyErrorBase = TaggedError("CompareDocxApplyError");
var COMPARE_REVISION_FORMATS = ["word", "folio-exact"];
var COMPARE_UNSUPPORTED_REASONS = Object.freeze([
  "story-missing-in-base",
  "story-missing-in-target",
  "story-not-editable",
  "unsupported-content"
]);
var InvalidCompareDocxOptionsErrorBase = TaggedError("InvalidCompareDocxOptionsError");

class InvalidCompareDocxOptionsError extends InvalidCompareDocxOptionsErrorBase {
}
var CompareDocxParseErrorBase = TaggedError("CompareDocxParseError");

class CompareDocxParseError extends CompareDocxParseErrorBase {
}
var MAX_CAUSE_DEPTH = 16;
var ARCHIVE_LOAD_FAILURES = new Set([
  "load-failed",
  "invalid-options"
]);
var inputLimitErrorIn = (cause) => {
  let current = cause;
  for (let depth = 0;depth < MAX_CAUSE_DEPTH; depth += 1) {
    if (current instanceof DocxArchiveError && !ARCHIVE_LOAD_FAILURES.has(current.reason) || current instanceof XmlResourceLimitError || current instanceof DocxSecurityError && current.reason === "resource-limit") {
      return current;
    }
    if (!(current instanceof Error))
      return;
    current = current.cause;
  }
  return;
};
var innermostMessage = (cause) => {
  let message = cause instanceof Error ? cause.message : String(cause);
  let current = cause;
  for (let depth = 0;depth < MAX_CAUSE_DEPTH; depth += 1) {
    if (!(current instanceof Error))
      break;
    message = current.message;
    current = current.cause;
  }
  return message;
};
var compareDocxParseError = (side, cause) => {
  const limit = inputLimitErrorIn(cause);
  return new CompareDocxParseError({
    message: `The ${side} document could not be parsed: ${limit === undefined ? innermostMessage(cause) : limit.message}`,
    side,
    refusal: limit === undefined ? { type: "unreadable" } : { type: "limit", error: limit },
    cause
  });
};

class CompareDocxApplyError extends CompareDocxApplyErrorBase {
}

class CompareDocxRoundTripError extends CompareDocxRoundTripErrorBase {
}

class CompareDocxOperationLimitError extends CompareDocxOperationLimitErrorBase {
}
var CompareDocxSerializeErrorBase = TaggedError("CompareDocxSerializeError");

class CompareDocxSerializeError extends CompareDocxSerializeErrorBase {
}
var compareDocxSerializeError = (context, cause) => new CompareDocxSerializeError({
  message: `${context}: ${cause instanceof Error ? cause.message : String(cause)}`,
  cause
});

class CompareDocxFinalParagraphMarkError extends CompareDocxFinalParagraphMarkErrorBase {
}
export {
  COMPARE_REVISION_FORMATS,
  COMPARE_UNSUPPORTED_REASONS,
  CompareDocxApplyError,
  CompareDocxFinalParagraphMarkError,
  CompareDocxOperationLimitError,
  CompareDocxParseError,
  CompareDocxRoundTripError,
  CompareDocxSerializeError,
  InvalidCompareDocxOptionsError,
  compareDocxParseError,
  compareDocxSerializeError
};
