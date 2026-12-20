// src/prosemirror/extensions/features/bidiShortcutController.ts
var createBidiShortcutController = () => {
  let armed = null;
  return {
    handleKeyDown(event) {
      if (event.key !== "Shift") {
        armed = null;
        return;
      }
      if (!(event.metaKey || event.ctrlKey)) {
        armed = null;
        return;
      }
      if (event.code === "ShiftLeft") {
        armed = "ltr";
      } else if (event.code === "ShiftRight") {
        armed = "rtl";
      } else {
        armed = null;
      }
    },
    handleKeyUp(event) {
      if (event.key !== "Shift") {
        return null;
      }
      const direction = armed;
      armed = null;
      return direction;
    }
  };
};
export {
  createBidiShortcutController
};
