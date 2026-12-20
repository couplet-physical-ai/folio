/**
 * Math Extension — inline/block math equation node (OMML)
 *
 * Represents Office Math Markup Language equations as atomic nodes.
 * Stores the raw OMML XML for round-trip fidelity and shows a plain
 * text fallback in the editor.
 */
import type { NodeExtension } from "../types.js";
export declare const MathExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
