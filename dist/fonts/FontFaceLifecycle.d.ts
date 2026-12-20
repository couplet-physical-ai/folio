import { Subscribable } from "../managers/Subscribable.js";
export declare class FontFaceLifecycle<Face> extends Subscribable<number> {
    private readonly remove;
    private state;
    constructor(remove: (faces: readonly Face[]) => void);
    beginReplacement(): (faces: readonly Face[]) => void;
    clear(): void;
    destroy(): void;
    private requireActive;
}
