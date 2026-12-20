type PointerDownListener = (event: PointerEvent) => void;
export declare const onDocumentPointerDown: (ownerDocument: Document, listener: PointerDownListener) => () => void;
export {};
