/**
 * Template-directives scan plugin.
 *
 * Scans the document for legal-template markers and exposes their
 * PM ranges so the paged-canvas overlay can paint rich widgets
 * (field chips, conditional/loop bands) in place of the raw
 * `{{ ... }}` / `{% ... %}` text. Mirrors the anonymization plugin's
 * shape via the shared {@link createDocScanPlugin} factory; the
 * document text is the only input, so there is no host-pushed config.
 *
 * The grammar itself is NOT defined here: the kinds and the marker
 * parser come from `@stll/template-conditions` ({@link scanMarkers}),
 * the docxtpl dialect of Jinja the fill pipeline uses. This file only
 * maps the scanner's text offsets onto ProseMirror positions, so a new
 * directive added to the shared grammar is highlighted here
 * automatically.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { EditorState, Plugin, PluginKey } from "prosemirror-state";
import { type DirectiveKind } from "@stll/template-conditions";
import type { DocScanState } from "./createDocScanPlugin.js";
export type { DirectiveKind };
export type DirectiveRange = {
    /** Inclusive PM doc position of the marker start. */
    from: number;
    /** Exclusive PM doc position of the marker end. */
    to: number;
    kind: DirectiveKind;
    /**
     * Field path, clause name, key, condition, or — for a `for` marker — the
     * array path the loop iterates (`{% for row in items %}` ⇒ `items`).
     */
    expr: string;
    /**
     * For an `if` / `elif` whose body is one field path plus a filter chain
     * (`{% if consented | checkbox | label("…") %}`), that path; `expr` keeps
     * the body as authored. Unset for every other tag.
     */
    conditionPath?: string;
    /** Clause-slot version selector, e.g. "v3" or "latest". */
    clauseVersion?: string;
    /** Loop alias of a `for` marker (`{% for row in items %}` ⇒ `row`); unset
     *  for every other kind. */
    alias?: string;
    /** True for block directives that occupy their own paragraph. */
    block: boolean;
};
/**
 * Nesting depth (0-based) of every block-directive opener, derived purely from
 * the scanned ranges by containment: walk the block openers/closers in document
 * order with a kind-aware stack, and record each opener's depth as the stack size
 * before it is pushed. Only `block:true` if/for pairs participate (inline markers
 * resolve within a paragraph and get no rail).
 *
 * Matching is kind-aware so a mid-edit / unbalanced template stays sane: a closer
 * pops the nearest opener of the *same family* (`{% endif %}` ⇒ `{% if %}`,
 * `{% endfor %}` ⇒ `{% for %}`), dropping any still-open openers nested above it;
 * a closer with no matching opener is ignored (never decrements a foreign block's
 * depth). A blind open/close counter would mis-count here: e.g. a stray
 * `{% endfor %}` between `{% if %}` and a nested `{% for %}` would wrongly pull
 * the inner `{% for %}` back to depth 0.
 *
 * Keyed by the opener's `from` PM position, which is unique per marker, so the
 * overlay can look a band's depth up from its opener range. This is a pure
 * function of the ranges (no layout), hence unit-testable in isolation; the
 * overlay caps the *visual* indentation separately.
 */
export declare const computeBlockDepths: (ranges: readonly DirectiveRange[]) => Map<number, number>;
export declare const scanDirectives: (doc: PMNode) => DirectiveRange[];
export declare const templateDirectivesKey: Readonly<{
    key: string;
    createKey: () => PluginKey<DocScanState<undefined, DirectiveRange>>;
    owns: (plugin: Plugin<DocScanState<undefined, DirectiveRange>>) => boolean;
    get: (state: EditorState) => Plugin<DocScanState<undefined, DirectiveRange>> | undefined;
    getState: (state: EditorState) => DocScanState<undefined, DirectiveRange> | undefined;
}>;
export type TemplateDirectivesPluginOptions = {
    onRangesChange?: (ranges: readonly DirectiveRange[]) => void;
};
export declare const createTemplateDirectivesPlugin: ({ onRangesChange, }?: TemplateDirectivesPluginOptions) => Plugin<DocScanState<undefined, DirectiveRange>>;
export declare const getTemplateDirectives: (state: EditorState) => readonly DirectiveRange[];
