import type { MeasuredLine } from "../layout-engine/types.js";
type PendingFill = {
    line: HTMLElement;
    band: NonNullable<MeasuredLine["characterFillBand"]>;
    layer: HTMLElement;
    runs: {
        element: HTMLElement;
        color: string;
    }[];
};
export declare const CHARACTER_FILL_BAND_ATTRIBUTE = "data-character-fill-band";
export declare const CHARACTER_FILL_BACKINGS_ATTRIBUTE = "data-character-fill-backings";
export declare function scheduleCharacterFillBand(line: HTMLElement, band: PendingFill["band"], textClass: string): void;
export {};
