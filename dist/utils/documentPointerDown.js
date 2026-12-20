// src/utils/documentPointerDown.ts
var registrations = new WeakMap;
var onDocumentPointerDown = (ownerDocument, listener) => {
  let existing = registrations.get(ownerDocument);
  if (!existing) {
    const listeners = new Set;
    const handle = (event) => {
      for (const callback of Array.from(listeners)) {
        if (listeners.has(callback))
          callback(event);
      }
    };
    ownerDocument.addEventListener("pointerdown", handle, true);
    existing = {
      listeners,
      detach: () => ownerDocument.removeEventListener("pointerdown", handle, true)
    };
    registrations.set(ownerDocument, existing);
  }
  const registration = existing;
  const callback = (event) => listener(event);
  registration.listeners.add(callback);
  return () => {
    if (!registration.listeners.delete(callback))
      return;
    if (registration.listeners.size > 0)
      return;
    registration.detach();
    registrations.delete(ownerDocument);
  };
};
export {
  onDocumentPointerDown
};
