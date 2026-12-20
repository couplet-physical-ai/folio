// src/paged-layout/readOnlyEditAttempt.ts
var MODIFIED_EDIT_KEYS = new Set(["b", "i", "u", "v", "x", "y", "z"]);
var PLAIN_EDIT_KEYS = new Set(["Backspace", "Delete", "Enter"]);
var isReadOnlyEditKey = (event) => {
  if (event.metaKey || event.ctrlKey) {
    return MODIFIED_EDIT_KEYS.has(event.key.toLowerCase());
  }
  if (event.altKey) {
    return false;
  }
  return event.key.length === 1 || PLAIN_EDIT_KEYS.has(event.key);
};
var refuseReadOnlyKey = (event, onEditAttempt) => {
  event.preventDefault();
  if (!event.repeat)
    onEditAttempt();
};
var isButtonActivationKey = (event) => event.key === "Enter" || event.key === " ";
export {
  isButtonActivationKey,
  isReadOnlyEditKey,
  refuseReadOnlyKey
};
