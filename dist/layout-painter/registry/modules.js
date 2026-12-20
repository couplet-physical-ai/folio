// src/layout-painter/registry/modules.ts
import { imageModule } from "./modules/image.js";
import { paragraphModule } from "./modules/paragraph.js";
import { tableModule } from "./modules/table.js";
import { textBoxModule } from "./modules/textBox.js";
import { createFeatureRegistry } from "./registry.js";
function createDefaultRegistry() {
  const registry = createFeatureRegistry();
  registry.register(paragraphModule);
  registry.register(tableModule);
  registry.register(imageModule);
  registry.register(textBoxModule);
  return registry;
}
export {
  createDefaultRegistry
};
