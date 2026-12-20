/**
 * List-marker resolution for paragraphs, including tracked numbering changes
 * (inserted, removed, and changed list markers).
 */
import type { FontAlternates } from "../../fonts/fontAlternates.js";
import type { ParagraphAttrs } from "../../layout-engine/types.js";
import type { ParagraphAttrs as PMParagraphAttrs, ParagraphPropertyChangeAttrs } from "../../prosemirror/schema/nodes.js";
import type { TextFormatting, Theme } from "../../types/document.js";
import type { DeepReadonly } from "../../types/documentModel.js";
export declare function applyMarkerAllCaps(marker: string | null, allCaps: boolean | undefined): string | null;
/**
 * Convert PM paragraph attrs to layout engine paragraph attrs.
 */
type ListMarkerRevision = NonNullable<ParagraphAttrs["listMarkerRevision"]>;
export type ListPropertyChange = ParagraphPropertyChangeAttrs;
export type ListPropertyFormatting = NonNullable<ListPropertyChange["previousFormatting"]>;
export declare function toListMarkerRevision(kind: ListMarkerRevision["kind"], info: ListPropertyChange["info"]): ListMarkerRevision;
export declare function isAddedNumberingChange(change: ListPropertyChange): change is ListPropertyChange & {
    previousFormatting: ListPropertyFormatting;
};
export declare function isRemovedNumberingChange(change: ListPropertyChange): change is ListPropertyChange & {
    previousFormatting: ListPropertyFormatting;
};
export declare function isChangedNumberingChange(currentNumPr: NonNullable<PMParagraphAttrs["numPr"]>, change: ListPropertyChange): change is ListPropertyChange & {
    previousFormatting: ListPropertyFormatting;
};
export declare function applyDeletedListMarkerAttrs(attrs: ParagraphAttrs, change: ListPropertyChange & {
    previousFormatting: ListPropertyFormatting;
}, theme: DeepReadonly<Theme> | null | undefined, fontAlternates: FontAlternates | undefined, paragraphMarkFormatting: () => DeepReadonly<TextFormatting> | undefined): void;
export {};
