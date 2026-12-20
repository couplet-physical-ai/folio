/**
 * Editor-side identity for one authored `w:r`, and the payload that element
 * carried which no formatting mark holds.
 *
 * Ordinary formatting marks cannot tell two adjacent source runs with
 * identical properties apart, so the save leg would fold them into one and
 * discard whichever record it did not keep. This mark is what keeps them
 * apart: it is in `getMarksKey`, so a change of identity is a run boundary,
 * and `joinsOwnedSourceRun` rejoins the leaves a page break cut out of one
 * authored run.
 *
 * `inclusive: false` settles the edges. The interior is settled by the strip
 * below: ProseMirror's stored marks at a position inside a span include every
 * mark of the preceding character, so text typed inside an authored run would
 * otherwise ride that run's `w:rsidR` — a claim about which editing session
 * wrote it. folio cannot register a session (`settings.xml`'s `w:rsids` is
 * copied through on every repack, and no save path mints one), so it must
 * never write a session id it did not read. Typed text becomes its own run
 * with no attributes instead, and `w:rsidRDefault` on the parent `w:p`
 * supplies the session the format itself says such a run belongs to.
 */
import { type Transaction } from "prosemirror-state";
import type { MarkExtension } from "../types.js";
type InsertedRange = {
    from: number;
    to: number;
};
/**
 * Every range `transactions` inserted, in the document they produced.
 *
 * A step map reports each replacement as an old span and the new span it
 * became; a new span longer than nothing is content the step put there, which
 * is exactly the text that may not claim an authored run. Each range is then
 * carried through the steps that followed it — the rest of its own
 * transaction, then every later one — so a batch applied together reports
 * positions in the document this hook is looking at rather than in an
 * intermediate one.
 *
 * An undo is not an insertion: it puts back what an edit took away, identity
 * included, and stripping that would leave the restored text claiming no run
 * it came from. `skip` names the transactions to pass over; they still carry
 * the ranges of the others forward.
 *
 * @internal Exported for the per-step equivalence test.
 */
export declare const insertedRanges: (transactions: readonly Transaction[], skip?: (transaction: Transaction) => boolean) => InsertedRange[];
export declare const RunIdentityExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
export {};
