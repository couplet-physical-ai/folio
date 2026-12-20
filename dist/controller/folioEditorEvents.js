// src/controller/folioEditorEvents.ts
var createFolioEditorEmitter = () => {
  const channels = {
    selectionChange: new Set,
    docChange: new Set,
    layoutComplete: new Set
  };
  return {
    on: (event, listener) => {
      channels[event].add(listener);
      return () => {
        channels[event].delete(listener);
      };
    },
    emit: (event, payload) => {
      for (const listener of [...channels[event]]) {
        listener(payload);
      }
    },
    clear: () => {
      for (const channel of Object.values(channels)) {
        channel.clear();
      }
    }
  };
};
export {
  createFolioEditorEmitter
};
