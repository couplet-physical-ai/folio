/**
 * A 128-bit hash of a string, for cache keys that must not keep the string.
 *
 * MurmurHash3's x86 128-bit construction over the string's UTF-16 code units,
 * two to a 32-bit word. It is not cryptographic: two strings an author did not
 * craft to collide share a hash with a chance of about n² / 2¹²⁹ among n keys.
 */
/** `text`'s 128-bit hash, as 32 hexadecimal digits. */
export declare const contentHash128: (text: string) => string;
