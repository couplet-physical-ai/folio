// src/prosemirror/extensions/create.ts
import { Priority } from "./types.js";
var copyOptions = (options) => ({
  ...options
});
var mergeDefaultOptions = (defaultOptions, options) => ({
  ...defaultOptions,
  ...options
});
var extensionHasDefaultOptions = (def) => def.defaultOptions !== undefined;
var nodeExtensionHasDefaultOptions = (def) => def.defaultOptions !== undefined;
var markExtensionHasDefaultOptions = (def) => def.defaultOptions !== undefined;
function createExtension(def) {
  return (options) => {
    if (extensionHasDefaultOptions(def)) {
      const mergedOptions = mergeDefaultOptions(def.defaultOptions, options);
      return {
        type: "extension",
        config: {
          name: def.name,
          priority: def.priority ?? Priority.Default,
          options: copyOptions(mergedOptions)
        },
        onSchemaReady(ctx) {
          return def.onSchemaReady(ctx, mergedOptions);
        }
      };
    }
    const mergedOptions = options ?? {};
    return {
      type: "extension",
      config: {
        name: def.name,
        priority: def.priority ?? Priority.Default,
        options: copyOptions(mergedOptions)
      },
      onSchemaReady(ctx) {
        return def.onSchemaReady(ctx, mergedOptions);
      }
    };
  };
}
function createNodeExtension(def) {
  return (options) => {
    if (nodeExtensionHasDefaultOptions(def)) {
      const mergedOptions = mergeDefaultOptions(def.defaultOptions, options);
      const nodeSpec = typeof def.nodeSpec === "function" ? def.nodeSpec(mergedOptions) : def.nodeSpec;
      return {
        type: "node",
        config: {
          name: def.name,
          priority: def.priority ?? Priority.Default,
          options: copyOptions(mergedOptions),
          schemaNodeName: def.schemaNodeName,
          nodeSpec
        },
        onSchemaReady(ctx) {
          return def.onSchemaReady?.(ctx, mergedOptions) ?? {};
        }
      };
    }
    const mergedOptions = options ?? {};
    const nodeSpec = typeof def.nodeSpec === "function" ? def.nodeSpec(mergedOptions) : def.nodeSpec;
    return {
      type: "node",
      config: {
        name: def.name,
        priority: def.priority ?? Priority.Default,
        options: copyOptions(mergedOptions),
        schemaNodeName: def.schemaNodeName,
        nodeSpec
      },
      onSchemaReady(ctx) {
        return def.onSchemaReady?.(ctx, mergedOptions) ?? {};
      }
    };
  };
}
function createMarkExtension(def) {
  return (options) => {
    if (markExtensionHasDefaultOptions(def)) {
      const mergedOptions = mergeDefaultOptions(def.defaultOptions, options);
      const markSpec = typeof def.markSpec === "function" ? def.markSpec(mergedOptions) : def.markSpec;
      return {
        type: "mark",
        config: {
          name: def.name,
          priority: def.priority ?? Priority.Default,
          options: copyOptions(mergedOptions),
          schemaMarkName: def.schemaMarkName,
          markSpec
        },
        onSchemaReady(ctx) {
          return def.onSchemaReady?.(ctx, mergedOptions) ?? {};
        }
      };
    }
    const mergedOptions = options ?? {};
    const markSpec = typeof def.markSpec === "function" ? def.markSpec(mergedOptions) : def.markSpec;
    return {
      type: "mark",
      config: {
        name: def.name,
        priority: def.priority ?? Priority.Default,
        options: copyOptions(mergedOptions),
        schemaMarkName: def.schemaMarkName,
        markSpec
      },
      onSchemaReady(ctx) {
        return def.onSchemaReady?.(ctx, mergedOptions) ?? {};
      }
    };
  };
}
export {
  createExtension,
  createMarkExtension,
  createNodeExtension
};
