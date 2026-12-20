/**
 * Generic "scan the document for ranges" plugin factory.
 *
 * Folio's editor lives off-screen (HiddenProseMirror) and PM
 * decorations never reach the visible paged DOM. Features that
 * need to paint over spans of text (anonymization highlights,
 * template-directive widgets) therefore keep a list of
 * `{ from, to, ... }` ranges in plugin state and let a paged-canvas
 * overlay project them through `selectionToRects`. This factory
 * owns that "hold ranges, rescan on doc change" half so each
 * feature only supplies its own `scan(doc, config)`.
 *
 * `config` is the scan input: the term list for anonymization, or
 * `undefined` for directive scanning (the document text is the only
 * input). Push a new config via {@link setDocScanConfigMeta}; the
 * plugin rescans on that and on every `docChanged` transaction.
 */
import type { Node as PMNode } from "prosemirror-model";
import { Plugin } from "prosemirror-state";
import type { EditorState } from "prosemirror-state";
import type { PluginKeyOwner } from "../pluginKeyOwner.js";
declare const SET_META = "set";
export type DocScanState<TConfig, TRange> = {
    config: TConfig;
    ranges: readonly TRange[];
};
export type DocScanPluginOptions<TConfig, TRange> = {
    key: PluginKeyOwner<DocScanState<TConfig, TRange>>;
    initialConfig: TConfig;
    /** Recompute the ranges from the current doc + config. */
    scan: (doc: PMNode, config: TConfig) => TRange[];
    /**
     * Push-side bridge for hosts that mirror the current range list
     * outside the PM state tree (counters, inspector facets). Called
     * on init, after every transaction that changes the range set,
     * and on teardown (with an empty list).
     */
    onRangesChange?: (ranges: readonly TRange[]) => void;
};
export declare const createDocScanPlugin: <TConfig, TRange>({ key, initialConfig, scan, onRangesChange, }: DocScanPluginOptions<TConfig, TRange>) => Plugin<DocScanState<TConfig, TRange>>;
export declare const setDocScanConfigMeta: <TConfig, TRange>(key: PluginKeyOwner<DocScanState<TConfig, TRange>>, config: TConfig) => {
    key: PluginKeyOwner<DocScanState<TConfig, TRange>>;
    payload: {
        type: typeof SET_META;
        config: TConfig;
    };
};
export declare const getDocScanRanges: <TConfig, TRange>(key: PluginKeyOwner<DocScanState<TConfig, TRange>>, state: EditorState) => readonly TRange[];
export {};
