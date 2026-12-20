import type { AbstractNumbering, NumberingDefinitions, NumberingInstance } from "../types/document.js";
/**
 * A style a numbering definition names, detached while the definition crosses
 * into a package that does not define the style yet.
 *
 * Numbering and styles name each other: a style's `w:numPr` names a numbering
 * instance, and a level's `w:pStyle`, an abstract's `w:styleLink` and
 * `w:numStyleLink`, and an override level's `w:pStyle` name styles. Importing
 * one before the other leaves a dangling reference either way, so the numbering
 * lands first without these links, and they come back with the styles.
 */
export type NumberingStyleLink = {
    slot: "styleLink";
    abstractNumId: number;
    styleId: string;
} | {
    slot: "numStyleLink";
    abstractNumId: number;
    styleId: string;
} | {
    slot: "level";
    abstractNumId: number;
    ilvl: number;
    styleId: string;
} | {
    slot: "override";
    numId: number;
    ilvl: number;
    styleId: string;
};
type DetachedAbstract = {
    abstract: AbstractNumbering;
    links: NumberingStyleLink[];
};
/** The abstract without the style links `isDefined` rejects, and those links. */
export declare const detachAbstractStyleLinks: (abstract: AbstractNumbering, isDefined: (styleId: string) => boolean) => DetachedAbstract;
type DetachedInstance = {
    instance: NumberingInstance;
    links: NumberingStyleLink[];
};
/** The instance without the override styles `isDefined` rejects, and those links. */
export declare const detachInstanceStyleLinks: (instance: NumberingInstance, isDefined: (styleId: string) => boolean) => DetachedInstance;
/**
 * `numbering` with each detached link restored under the id `resolve` gives
 * its style in the package now. A style that still has no id there stays
 * detached: the link would name nothing.
 */
export declare const reattachNumberingStyleLinks: (numbering: NumberingDefinitions, links: readonly NumberingStyleLink[], resolve: (styleId: string) => string | undefined) => NumberingDefinitions;
export {};
