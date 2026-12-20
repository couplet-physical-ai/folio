import { type DocumentOpRefusal } from "@stll/docx-core/ops";
import type { FolioAIEditSkipReason } from "../ai-edits/types.js";
import type { CanonicalRefusalGround } from "../types/canonicalCapabilities.js";
type CompilerRefusalSkip = {
    reason: FolioAIEditSkipReason;
    message: string;
    refusal?: CanonicalRefusalGround;
};
/** The skip a refused compilation reports. */
export declare const compilerRefusalSkip: ({ reason, message, }: DocumentOpRefusal) => CompilerRefusalSkip;
export {};
