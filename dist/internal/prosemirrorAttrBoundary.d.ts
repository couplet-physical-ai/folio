import type { Node as PMNode } from "prosemirror-model";
export type ProseMirrorAttrIssue = {
    readonly path: string;
    readonly message: string;
};
export type ReadProseMirrorAttrsResult<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    issues: readonly ProseMirrorAttrIssue[];
};
export declare const attrsRecord: (attrs: unknown) => Record<string, unknown>;
export declare const isRecord: (value: unknown) => value is Record<string, unknown>;
export declare const attrsResult: <T>(attrs: Record<string, unknown>, issues: ProseMirrorAttrIssue[]) => ReadProseMirrorAttrsResult<T>;
export declare const expectAttrs: <T>(result: ReadProseMirrorAttrsResult<T>, label: string) => T;
export declare function expectCachedNodeAttrs<T extends object>(node: PMNode, cache: WeakMap<PMNode, T>, reader: (node: PMNode) => ReadProseMirrorAttrsResult<T>, label: string): T;
export declare const expectNodeType: (node: PMNode, expected: string, issues: ProseMirrorAttrIssue[]) => void;
