/**
 * Verification of an applied template plan. The output package is read back
 * with the same reader that analysed the source and compared, block by block,
 * against what the plan resolves to from the source alone: text, stated
 * emphasis, notes, references, paragraph style and list membership, and the
 * integrity of every id the body uses. A kept template block must read as
 * the template has it.
 *
 * Limits. These are not compared, so a change to them passes:
 * - run formatting other than emphasis and highlight (fonts, sizes, colours)
 *   and paragraph formatting other than the style and the list, on placed
 *   and on kept blocks alike;
 * - the content of headers, footers and text boxes, beyond the fields they
 *   carry;
 * - cell spans and merges of a table;
 * - levels of the numbering part the plan neither patches nor restarts;
 * - what a field shows once it updates: a cached result is compared, the
 *   label a list will render is only predicted.
 */
import { Result } from "better-result";
import { type AnalyzedDocument } from "./blocks.js";
import { type ResolvedPlan } from "./plan.js";
import type { ApplyTemplatePlanOptions, TemplatePlan, TemplatePlanError, TemplatePlanReport, VerifyTemplatePlanOutputArgs } from "./types.js";
type ReportArgs = {
    source: AnalyzedDocument;
    template: AnalyzedDocument;
    output: Uint8Array;
    plan: TemplatePlan;
    resolved: ResolvedPlan;
    options: ApplyTemplatePlanOptions | undefined;
};
/** Read `output` back and report how it compares with the resolved plan. */
export declare const reportTemplatePlanOutput: ({ source, template, output, plan, resolved, options, }: ReportArgs) => Promise<Result<TemplatePlanReport, TemplatePlanError>>;
/**
 * Check `output` against `source`, `template` and `plan` without trusting
 * whoever wrote it: every expectation is derived again from the inputs.
 * A refused plan is an error; a failed check is a report with `ok: false`.
 */
export declare const verifyTemplatePlanOutput: (input: VerifyTemplatePlanOutputArgs) => Promise<Result<TemplatePlanReport, TemplatePlanError>>;
export {};
