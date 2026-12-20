/**
 * Where an offset into a block's clean text may fall.
 *
 * Offsets count UTF-16 code units, as JavaScript strings do. One character a
 * reader sees can span several: a character outside the Basic Multilingual
 * Plane is two (a surrogate pair), and a grapheme cluster — a letter and its
 * combining marks, an emoji joined with zero-width joiners, a flag's two
 * regional indicators — is several code points. An editing caret stands
 * only between two clusters.
 *
 * An offset between the two halves of a surrogate pair names no character at
 * all, and text cut there cannot be written: each half becomes a lone
 * surrogate, which XML cannot hold, so the save drops both and the character
 * disappears. Every offset an operation takes is refused there.
 *
 * An offset inside a grapheme cluster names a code point, and marks may start
 * there — a document can itself format a combining mark apart from its base,
 * and a comparison reproducing that formatting needs the same boundary — but
 * text written or broken there changes a character nobody named: the accent
 * of `é` moves onto the replacement, a family emoji falls apart into people.
 * Operations that change text or break a paragraph are refused there as well.
 */
/** Whether `offset` falls between the two halves of one surrogate pair of `text`. */
export declare const splitsSurrogatePair: (text: string, offset: number) => boolean;
/**
 * Whether `offset` falls inside one grapheme cluster of `text`, or between
 * the halves of a surrogate pair. Without `Intl.Segmenter` only the surrogate
 * pair is recognised.
 */
export declare const splitsGraphemeCluster: (text: string, offset: number) => boolean;
export type CharacterBoundaryStrictness = 
/** Refuse only an offset inside a surrogate pair: annotations. */
"codePoint"
/** Refuse any offset inside a grapheme cluster: edits of text and breaks. */
 | "grapheme";
/**
 * Why `offsets` do not all stand on a character boundary of `text`, naming
 * the first that does not and the character it cuts; `null` when they all do.
 */
export declare const describeCharacterSplit: (text: string, offsets: readonly number[], strictness: CharacterBoundaryStrictness) => string | null;
