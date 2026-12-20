// src/layout-painter/registry/registry.ts
import { panic } from "better-result";
import { renderFragment } from "../renderFragment.js";
var defaultFallback = ({ fragment, context, doc }) => renderFragment(fragment, context, { document: doc });
function createFeatureRegistry(options = {}) {
  const modules = new Map;
  const fallback = options.fallback ?? defaultFallback;
  const register = (mod) => {
    if (modules.has(mod.kind)) {
      panic(`FeatureRegistry: module for kind "${mod.kind}" is already registered`);
    }
    modules.set(mod.kind, mod);
  };
  const get = (kind) => {
    const found = modules.get(kind);
    if (!found) {
      return;
    }
    return found;
  };
  const has = (kind) => modules.has(kind);
  const render = ({
    fragment,
    block,
    measure,
    context,
    doc
  }) => {
    const mod = modules.get(fragment.kind);
    if (!mod || !block || !measure) {
      return fallback({ fragment, context, doc });
    }
    return mod.render({
      fragment,
      block,
      measure,
      context,
      doc
    });
  };
  return { register, get, has, render };
}
export {
  createFeatureRegistry
};
