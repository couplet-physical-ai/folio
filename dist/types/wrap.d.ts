/**
 * Wrap-type predicates shared across the layout pipeline.
 *
 * Mirrors eigenpal docx-editor `wrapTypes` so that the new textBoxFlow
 * predicates (eigenpal #474) and the existing image classifiers agree on
 * which OOXML wrap variants are floating, which paint over body text, and
 * which wrap around it.
 */
/**
 * OOXML text-wrap variants for a drawing anchor (`wp:inline` vs the
 * `wp:wrap*` elements). `inline` keeps the object in the text run; every other
 * variant takes it out of inline flow. Mirrors the eigenpal docx-editor union
 * so adapters share one wrap vocabulary.
 */
export type WrapType = "inline" | "square" | "tight" | "through" | "topAndBottom" | "behind" | "inFront";
/**
 * `true` for any wrap type that takes the object out of inline flow.
 * Includes `topAndBottom` and the wrapNone variants (`behind`/`inFront`):
 * those are anchored at absolute coordinates even though they don't shrink
 * line widths.
 */
export declare function isFloatingWrapType(wrapType: string | undefined): boolean;
/**
 * `true` for `behind` and `inFront` — wrapNone variants that don't shrink
 * line widths; text paints over or under the object.
 */
export declare function isWrapNone(wrapType: string | undefined): boolean;
/**
 * `true` for wrap types that actually divert lines around the object
 * (`square` / `tight` / `through`). Excludes `topAndBottom` (block flow)
 * and the wrapNone variants.
 */
export declare function wrapsAroundText(wrapType: string | undefined): boolean;
