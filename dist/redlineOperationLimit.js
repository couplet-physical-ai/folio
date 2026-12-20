// src/redlineOperationLimit.ts
import { TaggedError } from "better-result";
var MAX_GENERATED_REDLINE_OPERATIONS = 1e4;
var GenerateRedlineDocxOperationLimitErrorBase = TaggedError("GenerateRedlineDocxOperationLimitError");

class GenerateRedlineDocxOperationLimitError extends GenerateRedlineDocxOperationLimitErrorBase {
}
export {
  GenerateRedlineDocxOperationLimitError,
  MAX_GENERATED_REDLINE_OPERATIONS
};
