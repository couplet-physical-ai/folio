/**
 * Template Preview Values Plugin
 *
 * Live fill preview for template documents: given a map of field path →
 * typed value, every matching `{{path}}` marker is visually replaced by
 * the value — the marker text is hidden by an inline decoration and the
 * value is injected as a widget in its place. The document itself is
 * never modified; clearing the preview restores the markers.
 *
 * The same preview hides conditional blocks the host reports as not
 * applying: `conditions` maps an `{% if expr %}` expression to whether
 * its block applies, and a `false` block is hidden from its opener
 * through its `{% endif %}`. folio evaluates no expression.
 *
 * Two render modes: `highlighted` paints the substituted values with the
 * preview accent so it is unmistakably a preview, and keeps every
 * directive tag visible; `plain` renders the values as ordinary text and
 * drops the tag paragraphs of a block the host has ruled on, so it
 * approximates the generated document rather than the template.
 *
 * Updates are pushed via {@link setTemplatePreviewValues}; the host wires
 * this to its fill inputs.
 */
import { type EditorState, Plugin, type PluginKey } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { DecorationSet } from "prosemirror-view";
/** One formatted span of a rich preview value. The flags layer over the
 *  marker's host formatting: a host-bold marker keeps its bold, a span's
 *  own bold/italic ORs in on top. */
export type TemplatePreviewSpan = {
    text: string;
    bold?: boolean;
    italic?: boolean;
};
/** A preview value: plain text, or formatted spans when the value carries
 *  its own bold/italic (e.g. a registry lookup's formatted rendering). */
export type TemplatePreviewValue = string | {
    runs: TemplatePreviewSpan[];
};
/** Concatenated plain text of a preview value. */
export declare const templatePreviewValueText: (value: TemplatePreviewValue) => string;
/** Stable identity of a preview value (text + formatting), for decoration
 *  keys and change detection. Distinguishes a plain string from a rich
 *  value with the same text. */
export declare const templatePreviewValueFingerprint: (value: TemplatePreviewValue) => string;
export type TemplatePreviewValues = {
    /** Field path → value to display in place of `{{path}}` markers. */
    values: Record<string, TemplatePreviewValue>;
    /** `highlighted` marks substitutions with the preview accent. */
    mode: "highlighted" | "plain";
    /**
     * `if` expression → whether its block applies. The key is the expression
     * exactly as written between `{% if` and `%}`, trimmed; a tag that carries a
     * filter chain (`{% if consented | checkbox | label("…") %}`) also answers to
     * the bare path in front of the chain, so a host that keys by field path need
     * not repeat the chain. An expression the map does not mention is left as
     * authored. The host decides truthiness: folio evaluates nothing.
     *
     * `false` hides the block, opener through closer. `true` keeps the body and,
     * in `plain` mode, drops the block's tag paragraphs so the reader sees what
     * will be generated; `highlighted` mode keeps them.
     */
    conditions?: Record<string, boolean>;
};
/**
 * One `{{path}}` marker matched by an active preview value. Exposed on
 * the plugin state so the paged editor (whose visible pages never see
 * PM decorations) can project the same substitutions onto its overlay.
 */
export type TemplatePreviewEntry = {
    /** Inclusive PM doc position of the marker start. */
    from: number;
    /** Exclusive PM doc position of the marker end. */
    to: number;
    /** Field path the marker resolves to. */
    expr: string;
    /** The typed value displayed in place of the marker. */
    value: TemplatePreviewValue;
};
/**
 * One span the preview hides: a `false` block from its opener through its
 * closer, or a single directive tag of a `true` block in `plain` mode. Exposed
 * on the plugin state beside {@link TemplatePreviewEntry} so a surface that
 * never sees PM decorations can drop the same spans.
 */
export type TemplatePreviewHiddenRange = {
    /** Inclusive PM doc position of the span start. */
    from: number;
    /** Exclusive PM doc position of the span end. */
    to: number;
    /** The `if` expression of the block this span belongs to, as authored. */
    expr: string;
};
/**
 * Whether a hidden span swallows a block whole, i.e. covers every position of
 * its content, leaving it nothing to render. `pmStart`/`pmEnd` are the block
 * node's own positions, so its content is `[pmStart + 1, pmEnd - 1)`.
 *
 * The decoration path and the paged flow both drop a block on this predicate,
 * so the two surfaces hide exactly the same blocks; a block only partly covered
 * fails it and keeps its text, and the covered span alone is hidden.
 */
export declare const templatePreviewHidesWholeBlock: (range: TemplatePreviewHiddenRange, block: {
    pmStart: number;
    pmEnd: number;
}) => boolean;
type TemplatePreviewState = {
    preview: TemplatePreviewValues | null;
    entries: TemplatePreviewEntry[];
    hidden: TemplatePreviewHiddenRange[];
    decorationSet: DecorationSet;
};
export declare const templatePreviewValuesKey: Readonly<{
    key: string;
    createKey: () => PluginKey<TemplatePreviewState>;
    owns: (plugin: Plugin<TemplatePreviewState>) => boolean;
    get: (state: EditorState) => Plugin<TemplatePreviewState> | undefined;
    getState: (state: EditorState) => TemplatePreviewState | undefined;
}>;
export declare function createTemplatePreviewValuesPlugin(): Plugin<TemplatePreviewState>;
/** Push (or clear, with `null`) the live fill preview into the editor. */
export declare const setTemplatePreviewValues: (view: EditorView, preview: TemplatePreviewValues | null) => void;
export {};
