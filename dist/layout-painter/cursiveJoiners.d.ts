/**
 * Repair cursive letter connections that a face change severed.
 *
 * Browsers shape across an inline box boundary only while no shaping-relevant
 * property changes. Colour and underline are safe, so tracked-change and
 * comment marks already join. A face change is not: bold, italic, a different
 * size or a different family selects another font, shaping stops there, and a
 * cursive word split mid-word by such a run falls back to isolated forms and
 * visibly comes apart. Word joins straight through the same boundary.
 *
 * The repair is a zero-width joiner on each side of the boundary, carried in its
 * OWN span rather than appended to the run's text. That distinction is
 * load-bearing: `data-pm-start`/`data-pm-end` spans map DOM text offsets back to
 * ProseMirror positions for hit-testing, so growing a run's text node by a
 * character would desync every offset after it. A joiner span carries no pm
 * attributes, so the offset contract is untouched.
 *
 * Whether two runs share a face is decided by running the painter's own
 * `applyRunStyles` over a probe element for each side and diffing the result,
 * rather than by re-deriving the face from run fields. There is no second copy
 * of the font decisions to drift from the first, and a property this module has
 * never heard of counts as a face change: over-inserting a joiner is invisible,
 * missing one is not.
 *
 * KNOWN RESIDUAL — the measurer does not see this repair. Canvas `measureText`
 * ignores a joiner at a string edge (measuring the two halves with and without
 * one returns bit-identical widths), while DOM layout applies the joined forms.
 * So a repaired word paints at a different width than the measurer reserved, by
 * roughly the difference between isolated and medial advances.
 *
 * Which DIRECTION depends on the font: measured against two Arabic fallback
 * faces the divergence was -2.7px on one and +2.5px on the other. So it is a
 * bounded disagreement that can push a line either way, NOT a safe
 * over-reservation, and a line can therefore come out marginally too long. It
 * arises only on words that contain a face change, and
 * `tests/visual/measure-parity.spec.ts` holds it to a budget. Closing it needs widths from a real shaper
 * rather than canvas; until then the trade is a correct rendering against a
 * slightly wrong measurement, which beats a measurement that exactly matches a
 * visibly broken rendering.
 */
/** Marks a span as joiner furniture: no text of its own, no pm positions. */
export declare const JOINER_DATASET_KEY = "docxJoiner";
/** `applyRunStyles`, injected so this module does not import the painter back. */
export type ApplyRunStyles<TRun> = (element: HTMLElement, run: TRun) => void;
/** Which side(s) of a run need a joiner span. */
export type JoinerSides = {
    leading: boolean;
    trailing: boolean;
};
type PlanOptions<TRun> = {
    /** Runs in paint order, already sliced for the line and script-split. */
    runs: readonly TRun[];
    /** Text of a run, or undefined for a run that paints no text (image, break). */
    textOf: (run: TRun) => string | undefined;
    applyRunStyles: ApplyRunStyles<TRun>;
    doc: Document;
};
/**
 * Decide, for each run, whether it needs a joiner on either side.
 *
 * Only adjacent text-bearing runs are considered: an image or a tab between two
 * words means they were never connected, so no joiner belongs there.
 */
export declare function planCursiveJoiners<TRun>({ runs, textOf, applyRunStyles, doc, }: PlanOptions<TRun>): Map<TRun, JoinerSides>;
/**
 * Build a joiner span wearing `run`'s own painted styles, so shaping crosses
 * from that run into the joiner and takes the joined form.
 *
 * Without the matching styles the joiner would sit in a different face and the
 * repair would be a no-op that still looked applied.
 */
export declare function createJoinerSpan<TRun>(run: TRun, applyRunStyles: ApplyRunStyles<TRun>, doc: Document): HTMLElement;
/**
 * A run element wrapped with whatever joiners its boundaries need, ready to
 * spread into `append`. Returns the element alone when no repair applies.
 */
export declare function withCursiveJoiners<TRun>(runEl: HTMLElement, run: TRun, plan: Map<TRun, JoinerSides>, applyRunStyles: ApplyRunStyles<TRun>, doc: Document): HTMLElement[];
export {};
