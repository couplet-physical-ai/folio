// src/prosemirror/extensions/features/ImageDragExtension.ts
import { NodeSelection, Plugin } from "prosemirror-state";
import { createPluginKeyOwner } from "../../pluginKeyOwner.js";
import { createExtension } from "../create.js";
var imageDragKey = createPluginKeyOwner("imageDrag");
var ImageDragExtension = createExtension({
  name: "imageDrag",
  onSchemaReady(_ctx) {
    const plugin = new Plugin({
      key: imageDragKey.createKey(),
      props: {
        handleDOMEvents: {
          dragstart(view, event) {
            const { selection } = view.state;
            if (selection instanceof NodeSelection && selection.node.type.name === "image") {
              view.dom.classList.add("pm-image-dragging");
              const dragEvent = event;
              if (dragEvent.dataTransfer) {
                dragEvent.dataTransfer.effectAllowed = "move";
                const ghost = document.createElement("div");
                ghost.style.cssText = "position: fixed; left: -9999px; top: -9999px; " + "opacity: 0.6; pointer-events: none; " + "border: 2px dashed var(--doc-primary, #2563eb); " + "border-radius: 4px; background: rgba(37, 99, 235, 0.08);";
                ghost.style.width = `${selection.node.attrs["width"] || 100}px`;
                ghost.style.height = `${selection.node.attrs["height"] || 100}px`;
                document.body.append(ghost);
                dragEvent.dataTransfer.setDragImage(ghost, 0, 0);
                requestAnimationFrame(() => {
                  ghost.remove();
                });
              }
            }
            return false;
          },
          dragend(view) {
            view.dom.classList.remove("pm-image-dragging");
            const indicators = view.dom.querySelectorAll(".pm-drop-indicator");
            for (const el of indicators) {
              el.remove();
            }
            return false;
          },
          dragover(view, event) {
            const { selection } = view.state;
            if (selection instanceof NodeSelection && selection.node.type.name === "image") {
              const dragEvent = event;
              dragEvent.preventDefault();
              if (dragEvent.dataTransfer) {
                dragEvent.dataTransfer.dropEffect = "move";
              }
            }
            return false;
          },
          drop(view) {
            view.dom.classList.remove("pm-image-dragging");
            const indicators = view.dom.querySelectorAll(".pm-drop-indicator");
            for (const el of indicators) {
              el.remove();
            }
            return false;
          }
        }
      }
    });
    return {
      plugins: [plugin]
    };
  }
});
export {
  ImageDragExtension
};
