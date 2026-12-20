import { type EditorState, Plugin, type Transaction } from "prosemirror-state";
type InputRuleHandler = (state: EditorState, match: RegExpMatchArray, start: number, end: number) => Transaction | null;
type InputRuleOptions = {
    undoable?: boolean;
    inCode?: boolean | "only";
};
export declare class InputRule {
    readonly match: RegExp;
    readonly handler: InputRuleHandler;
    readonly undoable: boolean;
    readonly inCode: boolean | "only";
    constructor(match: RegExp, handler: InputRuleHandler, options?: InputRuleOptions);
}
export declare const inputRules: ({ rules, }: {
    rules: readonly InputRule[];
}) => Plugin;
export declare const undoInputRule: (state: EditorState, dispatch?: (tr: Transaction) => void) => boolean;
export {};
