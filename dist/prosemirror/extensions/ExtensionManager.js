// src/prosemirror/extensions/ExtensionManager.ts
import { panic } from "better-result";
import { Schema } from "prosemirror-model";
import { createExtensionRuntime } from "../../internal/extensionRuntime.js";

class ExtensionManager {
  extensions;
  schema = null;
  plugins = [];
  commands = {};
  constructor(extensions) {
    this.extensions = [...extensions].toSorted((a, b) => a.config.priority - b.config.priority);
  }
  buildSchema() {
    const nodes = {};
    const marks = {};
    for (const ext of this.extensions) {
      if (ext.type === "node") {
        nodes[ext.config.schemaNodeName] = ext.config.nodeSpec;
      } else if (ext.type === "mark") {
        marks[ext.config.schemaMarkName] = ext.config.markSpec;
      }
    }
    this.schema = new Schema({ nodes, marks });
  }
  initializeRuntime() {
    if (!this.schema) {
      panic("ExtensionManager: buildSchema() must be called before initializeRuntime()");
    }
    const runtime = createExtensionRuntime(this.extensions, this.schema);
    this.plugins = runtime.plugins;
    this.commands = runtime.commandRegistry;
  }
  getSchema() {
    if (!this.schema) {
      panic("ExtensionManager: buildSchema() must be called first");
    }
    return this.schema;
  }
  getPlugins() {
    return this.plugins;
  }
  getCommands() {
    return this.commands;
  }
  getCommand(name) {
    return this.commands[name];
  }
  requireCommand(name) {
    const command = this.getCommand(name);
    if (!command) {
      panic(`ExtensionManager: command "${name}" is not registered`);
    }
    return command;
  }
  destroy() {
    this.plugins = [];
    this.commands = {};
  }
}
export {
  ExtensionManager
};
