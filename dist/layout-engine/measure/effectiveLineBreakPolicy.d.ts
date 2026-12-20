import type { ParagraphAttrs, TextRun } from "../types.js";
import type { LineBreakPolicy } from "./lineBreakProvider.js";
type EffectiveAutomaticHyphenation = Readonly<{
    type: "disabled";
}> | Readonly<{
    type: "enabled";
    consecutiveLineLimit: number;
    hyphenationZoneTwips: number;
}>;
type EffectiveLineBreakPolicy = Readonly<{
    /** Exact provider inputs; omitted OOXML values stay omitted for custom providers. */
    provider: Readonly<LineBreakPolicy>;
    /** `w:overflowPunct` defaults to enabled when omitted. */
    hangingPunctuation: boolean;
    /** Effective document and paragraph automatic-hyphenation state. */
    automaticHyphenation: EffectiveAutomaticHyphenation;
}>;
type ResolveEffectiveLineBreakPolicyOptions = {
    attrs: ParagraphAttrs | undefined;
    run: TextRun;
};
/** Resolve all authored line-breaking inputs used while measuring one text run. */
export declare const resolveEffectiveLineBreakPolicy: ({ attrs, run, }: ResolveEffectiveLineBreakPolicyOptions) => EffectiveLineBreakPolicy;
/** Cache fragments for every paragraph attribute consumed by the resolver. */
export declare const lineBreakPolicyCacheParts: (attrs: ParagraphAttrs) => readonly string[];
export {};
