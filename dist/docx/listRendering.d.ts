import type { ListRendering } from "../types/document.js";
import { type NumberingMap } from "./numberingParser.js";
/** Compare scalar fields directly; only nested records need canonical ordering. */
export declare const listRenderingDefinitionsMatch: (left: ListRendering, right: ListRendering) => boolean;
export type ListRenderingDefinition = {
    rendering: ListRendering | null;
    nextSlotOffset: number | undefined;
};
/** Resolve numbering facts independently of any paragraph's cached counters. */
export declare const resolveListRenderingDefinition: (numPr: {
    numId: number;
    ilvl?: number;
}, numbering: NumberingMap | undefined) => ListRenderingDefinition;
/** Keep content-derived counter/folded-field facts only while their definition is current. */
export declare const resolveCachedListRendering: (cached: ListRendering | undefined, { rendering, nextSlotOffset }: ListRenderingDefinition) => ListRendering | null;
