/**
 * Apply a source document onto a template from a plan: the output is the
 * template's own package with a new main story. Parts the plan does not
 * touch keep their bytes; the ones it does are spliced, not re-serialized.
 */
import { Result } from "better-result";
import type { ApplyTemplatePlanArgs, ApplyTemplatePlanResult } from "./types.js";
import { TemplatePlanError } from "./types.js";
/** The list a LISTNUM field counts in by name, unless it is built in. */
export declare const namedListOf: (instruction: string) => string | null;
/**
 * Apply `source` onto `template` as `plan` says and verify the result.
 *
 * The plan names blocks by id and pins them by hash; the text itself always
 * comes from the source. The output is refused, with the report attached,
 * unless every placed block reads back identical.
 */
export declare const applyTemplatePlan: (input: ApplyTemplatePlanArgs) => Promise<Result<ApplyTemplatePlanResult, TemplatePlanError>>;
