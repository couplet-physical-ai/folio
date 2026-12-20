export declare const OMIT_REASONS: ReadonlySet<string>;
export declare const PLAN_HIGHLIGHT_COLORS: ReadonlySet<string>;
/**
 * Whether `text` is plain text a `w:t` holds as written: no control
 * characters, no tab or line end, and no half of a surrogate pair.
 */
export declare const isPlainText: (text: string) => boolean;
/** Why `plan` is not a version 1 template plan, or null when it is one. */
export declare const planShapeIssue: (plan: unknown) => string | null;
