// src/prosemirror/pluginKeyOwner.ts
import { panic } from "better-result";
import { PluginKey } from "prosemirror-state";
var PLUGIN_KEY_PREFIX = "stll.folio.plugin.";
var METADATA_KEY_PREFIX = "stll.folio.meta.";
var PLUGIN_OWNER_BRAND = Symbol.for("stll.folio.plugin.owner");
var createPluginKeyOwner = (name) => {
  const pluginsByState = new WeakMap;
  const owns = (plugin) => plugin.spec.key !== undefined && PLUGIN_OWNER_BRAND in plugin.spec.key && plugin.spec.key[PLUGIN_OWNER_BRAND] === name;
  const get = (state) => {
    if (pluginsByState.has(state))
      return pluginsByState.get(state);
    let found;
    for (const plugin of state.plugins) {
      if (!owns(plugin))
        continue;
      if (found)
        panic(`Multiple plugins belong to ${name} in one editor state`);
      found = plugin;
    }
    pluginsByState.set(state, found);
    return found;
  };
  return Object.freeze({
    key: `${METADATA_KEY_PREFIX}${name}`,
    createKey: () => {
      const key = new PluginKey(`${PLUGIN_KEY_PREFIX}${name}`);
      Object.defineProperty(key, PLUGIN_OWNER_BRAND, { value: name });
      return key;
    },
    owns,
    get,
    getState: (state) => get(state)?.getState(state)
  });
};
export {
  createPluginKeyOwner
};
