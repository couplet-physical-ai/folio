import { type TaggedErrorClass } from "better-result";
export declare const MAX_GENERATED_REDLINE_OPERATIONS = 10000;
declare const GenerateRedlineDocxOperationLimitErrorBase: TaggedErrorClass<"GenerateRedlineDocxOperationLimitError">;
export declare class GenerateRedlineDocxOperationLimitError extends GenerateRedlineDocxOperationLimitErrorBase<{
    message: string;
}> {
}
export {};
