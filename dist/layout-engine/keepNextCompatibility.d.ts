import type { LayoutOptions } from "./types.js";
/**
 * How a `w:keepNext` group (§17.3.1.15) that does not fit leaves the page.
 * From `compatibilityMode` 15, the member nearest the overflow that may split
 * gives its last lines to the next page; earlier modes move the group whole
 * from its first member.
 */
export declare const keepNextOverflowForCompatibility: (compatibilityMode: number | undefined) => NonNullable<LayoutOptions["keepNextOverflow"]>;
