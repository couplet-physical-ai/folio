import { sanitizeExternalUrl } from "@stll/docx-core";
export { sanitizeExternalUrl };
export declare function normalizeUserUrl(rawUrl: string): string;
export declare function isAllowedUserUrl(rawUrl: string): boolean;
export type AnchorTargetAttrs = {
    target: string;
    rel: string;
};
export declare function anchorTargetAttrs(authoredFrame: string | undefined): AnchorTargetAttrs;
/** `window.open` features carrying the same guarantees as {@link ANCHOR_REL}. */
export declare function windowFeaturesFor({ rel }: AnchorTargetAttrs): string;
