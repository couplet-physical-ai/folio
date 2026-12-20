// src/prosemirror/executeEditorCommand.ts
var owners = new WeakMap;
var registerEditorCommandOwner = (view, execute) => {
  owners.set(view, execute);
  return () => {
    owners.delete(view);
  };
};
var hasEditorCommandOwner = (view) => owners.has(view);
var executeEditorCommand = (view, command) => {
  const handled = owners.get(view)?.(command);
  if (handled !== undefined)
    return handled;
  return command(view.state, (transaction) => view.dispatch(transaction), view);
};
var executeFirstEditorCommand = (view, commands) => {
  for (const command of commands) {
    const handled = owners.get(view)?.(command);
    if (handled !== undefined)
      return handled;
    if (command(view.state, (transaction) => view.dispatch(transaction), view))
      return true;
  }
  return false;
};
export {
  executeEditorCommand,
  executeFirstEditorCommand,
  hasEditorCommandOwner,
  registerEditorCommandOwner
};
