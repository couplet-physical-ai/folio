import type { LayoutOptions } from "./types.js";
type ColumnBalancing = NonNullable<LayoutOptions["columnBalancing"]>;
/** `w:noColumnBalance` is ignored beginning with compatibility mode 15. */
export declare const columnBalancingForCompatibility: (noColumnBalance: boolean | undefined, compatibilityMode: number | undefined) => ColumnBalancing;
export {};
