type ReadOnlyEditKeyEvent = Pick<KeyboardEvent, "altKey" | "ctrlKey" | "key" | "metaKey">;
export declare const isReadOnlyEditKey: (event: ReadOnlyEditKeyEvent) => boolean;
type RefusedKeyEvent = Pick<KeyboardEvent, "repeat" | "preventDefault">;
/**
 * Refuses a keydown on a read-only surface: cancels its default action and
 * reports one edit attempt per press. A held key auto-repeats; its repeats
 * are the same attempt, so they are cancelled without reporting. Every
 * read-only key path (editor surface, pages container, toolbar shortcuts,
 * gated controls) refuses through here.
 */
export declare const refuseReadOnlyKey: (event: RefusedKeyEvent, onEditAttempt: () => void) => void;
/** Enter and Space activate a focused button. */
export declare const isButtonActivationKey: (event: Pick<KeyboardEvent, "key">) => boolean;
export {};
