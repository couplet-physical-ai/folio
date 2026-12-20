/**
 * Footnotes and endnotes are paired by the notes they are, not by their ids.
 *
 * A note's `w:id` is a package-local number, and word processors number the
 * notes in reference order when they save: a revision that adds one note before the
 * fifth can give the old fifth note id 6, the old sixth id 7, and so on. Pairing
 * the two packages' note stories by id then compares each later note with its
 * predecessor, and the note the revision adds has no story in the base at all,
 * so its content is left out of the redline and its reference names nothing.
 *
 * So before either package is read, the revised package's notes are matched
 * to the base's in reference order (equal text first, then the most similar
 * note between two equal ones), and renumbered to the ids of the base notes
 * they answer to. A note only the revision has takes a fresh id, and the base
 * gains a copy of that note under the id. The comparison then records the
 * reference to it as an inserted reference, and rejecting the redline leaves
 * the copy referenced by nothing, which the next save drops.
 *
 * This works on the markup and gives up, leaving both packages as they are,
 * on anything it does not recognise.
 */
import { Result } from "better-result";
import { type CompareDocxParseError } from "./types.js";
export type AlignedNotePackages = {
    base: ArrayBuffer;
    target: ArrayBuffer;
};
/**
 * The two packages with the revised notes renumbered to the base notes they
 * answer to, and a base copy of each note only the revision has.
 * Either package comes back as it arrived when nothing needs to change.
 * This is the comparison's first read of either package, so it is where a
 * package past a resource bound is refused.
 */
export declare const alignNoteIdentities: (base: ArrayBuffer, target: ArrayBuffer) => Promise<Result<AlignedNotePackages, CompareDocxParseError>>;
