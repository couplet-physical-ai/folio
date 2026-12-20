// src/prosemirror/clipboardIntent.ts
var handlers = new WeakMap;
var registerClipboardIntentHandler = (view, handler) => {
  handlers.set(view, handler);
};
var dispatchClipboardIntent = (view, slice) => handlers.get(view)?.(slice, true);
export {
  dispatchClipboardIntent,
  registerClipboardIntentHandler
};
