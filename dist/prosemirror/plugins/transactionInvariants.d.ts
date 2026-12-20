/**
 * Transaction invariants: a development and test aid that checks the editor
 * document after every transaction, so a command that leaves a document the
 * save path will refuse fails where it happens rather than at save.
 *
 * Off by default. {@link ExtensionManager} installs it when
 * `globalThis.__folioTransactionInvariants` is `{ enabled: true }` at the time
 * the runtime is initialized; the core test preload sets that flag, which turns
 * every editor test built on the extension manager into a validity check. A
 * host may set it in a development build. Production code never reads it
 * otherwise.
 *
 * The checks are the ones the document-model validator makes that the editor
 * state can answer on its own:
 * - the ProseMirror document is structurally valid (node and mark attributes,
 *   bookmark pairing), incrementally cached per node;
 * - every paragraph numbering reference names an instance the document's
 *   numbering defines.
 */
import { Plugin } from "prosemirror-state";
import type { EditorState, Transaction } from "prosemirror-state";
export type TransactionInvariantFlags = {
    /** Install the invariant plugin in every extension-manager runtime. */
    enabled?: boolean;
};
declare global {
    var __folioTransactionInvariants: TransactionInvariantFlags | undefined;
}
/** Whether new extension-manager runtimes install the invariant plugin. */
export declare const areTransactionInvariantsEnabled: () => boolean;
export type TransactionInvariantIssue = {
    path: string;
    message: string;
    /** Position of the node the issue sits on, when the check knows it. */
    pos?: number;
};
export declare class TransactionInvariantError extends Error {
    readonly issues: readonly TransactionInvariantIssue[];
    readonly steps: readonly unknown[];
    constructor(issues: readonly TransactionInvariantIssue[], transactions: readonly Transaction[]);
}
/** Every invariant the state breaks; empty when it is sound. */
export declare const checkEditorStateInvariants: (state: EditorState) => TransactionInvariantIssue[];
/**
 * Throw a {@link TransactionInvariantError} naming the offending steps when a
 * document-changing transaction leaves the state with an issue it did not
 * have before.
 */
export declare const createTransactionInvariantPlugin: () => Plugin;
// Written by bun build for @stll/folio-core from ../../../src/prosemirror/plugins/transactionInvariants.ts
