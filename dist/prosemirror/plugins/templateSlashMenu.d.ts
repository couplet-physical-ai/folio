/**
 * Template slash-menu trigger plugin.
 *
 * Watches the template editor for a `/` typed at a marker boundary (start of a
 * text block or right after whitespace) and tracks the query the author types
 * after it. The plugin owns only the *trigger* state — `{active, from, query}` —
 * and the keyboard contract while active; the floating menu UI and the actual
 * marker insertion live in the host (template-studio), which subscribes via
 * {@link TemplateSlashMenuPluginOptions.onChange} and resolves keys via
 * {@link TemplateSlashMenuPluginOptions.onKeyAction}.
 *
 * The trigger guard is deliberately strict so the menu never misfires inside
 * ordinary legal prose: dates (`30/06`), `and/or`, and URLs all have a non-space
 * char before the `/`, so only a leading or post-whitespace `/` opens the menu.
 *
 * The host replaces the trigger with a marker through the editor. Removing
 * the slash closes the menu. A host may also dismiss it without editing.
 */
import type { EditorState, PluginKey, Transaction } from "prosemirror-state";
import { Plugin } from "prosemirror-state";
export type TemplateSlashMenuState = {
    active: false;
    from: null;
    to: null;
    query: "";
} | {
    active: true;
    from: number;
    to: number;
    query: string;
};
/**
 * Keyboard intents the plugin forwards to the host while the menu is open. The
 * host owns the highlighted row and the menu list, so it decides whether each
 * key is consumed; returning `true` lets the plugin `preventDefault` the event.
 */
export type TemplateSlashMenuKeyAction = "up" | "down" | "forward" | "back" | "commit" | "dismiss";
export type TemplateSlashMenuPluginOptions = {
    /** Fires whenever the trigger state changes (open, query edit, close). */
    onChange?: (state: TemplateSlashMenuState) => void;
    /**
     * Resolve a navigation/commit key while the menu is open. Returns `true` when
     * the host consumed it (so the plugin swallows the event).
     *  - `up`/`down`    move the highlighted row.
     *  - `forward`      ArrowRight: enter a submenu row.
     *  - `back`         ArrowLeft: step out of a submenu.
     *  - `commit`       Enter: the host inserts the marker, then dispatches a
     *                   clearing transaction; the plugin does not mutate the doc.
     *  - `dismiss`      Escape: the host backs out of a submenu and returns `true`
     *                   to keep the menu open, or returns `false` to let the
     *                   plugin tear the trigger down.
     */
    onKeyAction?: (action: TemplateSlashMenuKeyAction) => boolean;
};
export declare const templateSlashMenuKey: Readonly<{
    key: string;
    createKey: () => PluginKey<TemplateSlashMenuState>;
    owns: (plugin: Plugin<TemplateSlashMenuState>) => boolean;
    get: (state: EditorState) => Plugin<TemplateSlashMenuState> | undefined;
    getState: (state: EditorState) => TemplateSlashMenuState | undefined;
}>;
/** Attach the trigger to the authorized typing transaction, so refused
 * input cannot open the menu and the slash is a single undoable edit. */
export declare const markTemplateSlashInput: (state: EditorState, from: number, transaction: Transaction) => void;
export declare const templateSlashMenuPlugin: (options?: TemplateSlashMenuPluginOptions) => Plugin<TemplateSlashMenuState>;
export declare const getTemplateSlashMenu: (state: EditorState) => TemplateSlashMenuState;
/** Clear the trigger. Set on the host's marker-insert transaction so the
 *  insertion and the teardown commit together. */
export declare const clearTemplateSlashMenu: (tr: Transaction) => Transaction;
/** Delete just the query chars typed after `/`, keeping the `/` and the trigger
 *  active so a submenu can start its own search from a blank query. No-op (and
 *  returns the unmodified state) when no trigger is active or the query is
 *  already empty. */
export declare const resetTemplateSlashQuery: (state: EditorState) => Transaction | null;
/** Delete the `/query` the author typed, returning the PM range it occupied so
 *  the host can insert a marker in its place. Returns null when no trigger is
 *  active. The returned transaction also clears the trigger state. */
export declare const consumeTemplateSlashQuery: (state: EditorState) => {
    tr: Transaction;
    from: number;
    to: number;
} | null;
