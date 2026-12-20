import type { CounterFormat } from "../types/document.js";
export type ResolvedListComponent = {
    level: number;
    relativeStart: number;
    start: number;
    end: number;
};
export type ResolvedListTemplate = {
    value: string;
    components: readonly ResolvedListComponent[];
};
type ResolveListTemplateOptions = {
    template: string;
    counters: readonly number[];
    levelFormats?: readonly (CounterFormat | undefined)[] | undefined;
    forceDecimal?: boolean | undefined;
};
export declare function resolveListTemplate(options: ResolveListTemplateOptions): string;
export declare function resolveListTemplateWithComponents({ template, counters, levelFormats, forceDecimal, }: ResolveListTemplateOptions): ResolvedListTemplate;
export {};
