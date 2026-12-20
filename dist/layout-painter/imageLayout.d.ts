/**
 * Image layout helpers shared between framework adapters (React, Vue, ...).
 *
 * Everything here is framework-agnostic: pure DOM math + pure functions over
 * OOXML wrap-type vocabulary. The corresponding UI bindings (right-click menu,
 * toolbar dropdown) live in each framework adapter and call into these.
 *
 * Ported from eigenpal/docx-editor `layout-painter/imageLayout.ts`.
 */
import type { FlowBlock, Measure } from "../layout-engine/types.js";
import type { ImageAttrs } from "../prosemirror/schema/nodes.js";
import type { WrapType } from "../types/wrap.js";
import type { BlockLookup } from "./index.js";
/**
 * Anchored wrap-type targets — the OOXML wrap types except `inline`.
 * Defined locally because the fork's `ImageExtension` does not export the
 * layout-target vocabulary the way upstream does.
 */
export type AnchorWrapType = Exclude<WrapType, "inline">;
/**
 * User-facing layout choices that mirror Word's Wrap Text menu. `squareLeft`
 * floats the image left (text wraps on the right); `squareRight` floats it
 * right; `inline` flows it as a glyph; the remaining targets are 1:1 with
 * their OOXML wrap types.
 */
export type ImageLayoutTarget = AnchorWrapType | "squareLeft" | "squareRight" | "inline";
/**
 * Walk up from a click target to the nearest rendered image element, returning
 * just the element (no PM position parsing). Used by the left-click selection
 * path in both adapters — `data-pm-start` is read separately by callers that
 * need the position. Returns the element when the click was directly on an
 * inline `<img.layout-run-image>` OR inside one of the container classes
 * registered in `LAYOUT_IMAGE_CLASSES`.
 */
export declare function findImageElement(target: EventTarget | null): HTMLElement | null;
/**
 * Map an image's current OOXML attrs onto the menu's choice vocabulary so the
 * menu can highlight the active option. Returns null for `topAndBottom` and
 * any unknown wrap type — those don't have a directional menu entry.
 *
 * `cssFloat` accepts both `null` and `undefined` so framework adapters can
 * use either as their "unset" sentinel without an extra normalisation step.
 */
export declare function deriveLayoutChoice(wrapType: WrapType, cssFloat?: ImageAttrs["cssFloat"] | null): ImageLayoutTarget | null;
/**
 * Hint to the framework's icon registry for which Material Symbol — or
 * equivalent — to render alongside each option. Bindings own the icon
 * component itself.
 */
export type ImageLayoutIconHint = "inline" | "squareLeft" | "squareRight" | "behind" | "inFront";
export type ImageLayoutOptionDef = {
    /** Choice value — what gets dispatched on click. */
    choice: ImageLayoutTarget;
    /** i18n key under `imageWrap.menu.*`. */
    i18nLabelKey: string;
    /** i18n key under `imageWrap.menuDesc.*`. */
    i18nDescKey: string;
    /** Hint for the framework's icon registry. */
    iconHint: ImageLayoutIconHint;
};
/** Mirrors Word's Wrap Text menu — five directional options. */
export declare const IMAGE_LAYOUT_OPTIONS: readonly ImageLayoutOptionDef[];
/**
 * Whether a given option is enabled for an image with the given current wrap
 * type. Every option stays clickable — picking the option that matches the
 * current state is a no-op (the PM command early-returns), which matches
 * Word's behavior. Kept around for forward-compatibility (e.g. future
 * read-only mode), but currently always returns true.
 */
export declare function isImageLayoutOptionEnabled(_option: ImageLayoutOptionDef, _currentWrapType: WrapType): boolean;
/**
 * Build the painter's `block.id → { block, measure }` lookup from the parallel
 * blocks/measures arrays. Shared by both adapters' paint step.
 */
export declare function buildBlockLookup(blocks: FlowBlock[], measures: Measure[]): BlockLookup;
