import type { ParagraphAttrs } from "./schema/nodes.js";
type AutospacingBase = NonNullable<ParagraphAttrs["_autospacingBase"]>;
type AutospacingSide = "before" | "after";
export declare function normalizeAutospacingBaseValue(value: unknown): number | null;
export declare function setAutospacingBaseValue(base: AutospacingBase, side: AutospacingSide, value: unknown): void;
export declare function hasAutospacingBaseSide(base: ParagraphAttrs["_autospacingBase"] | null | undefined, side: AutospacingSide): boolean;
export declare function autospacingMatchesBase(base: ParagraphAttrs["_autospacingBase"] | null | undefined, side: AutospacingSide, currentValue: unknown): boolean;
export {};
