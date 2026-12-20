// src/utils/findVerticalScrollParent.ts
function findVerticalScrollParent(el) {
  let parent = el.parentElement;
  while (parent && parent !== document.documentElement) {
    const { overflowY } = getComputedStyle(parent);
    if ((overflowY === "auto" || overflowY === "scroll") && parent.scrollHeight > parent.clientHeight + 1) {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}
function findVerticalScrollParentOrRoot(el) {
  return findVerticalScrollParent(el) ?? document.documentElement;
}
export {
  findVerticalScrollParent,
  findVerticalScrollParentOrRoot
};
