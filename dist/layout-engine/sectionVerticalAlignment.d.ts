import type { VerticalAlign } from "@stll/docx-core/model";
import type { Layout } from "./types.js";
/** Align each page's body inside the authored section content frame. */
export declare const applySectionVerticalAlignment: (layout: Layout, alignments: readonly (VerticalAlign | undefined)[] | undefined) => Layout;
