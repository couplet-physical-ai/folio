// src/controller/activeEditorStory.ts
var NO_ACTIVE_STORY = { type: "none", view: null };
var resolveActiveEditorStory = ({
  bodyView,
  headerFooterView,
  noteView
}) => {
  if (noteView) {
    return { type: "note", view: noteView };
  }
  if (headerFooterView) {
    return { type: "headerFooter", view: headerFooterView };
  }
  if (bodyView) {
    return { type: "body", view: bodyView };
  }
  return NO_ACTIVE_STORY;
};
export {
  resolveActiveEditorStory
};
