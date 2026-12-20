// src/prosemirror/extensions/features/clipboardTrackedRevisions.ts
import { panic, Result } from "better-result";
import { mintRevisionId } from "../../plugins/revisionIds.js";
var CLIPBOARD_REVISION_ATTRIBUTES = [
  "id",
  "lang",
  "dir",
  "title",
  "style"
];
var authorFromClipboardRevision = (cite) => {
  if (!cite)
    return "";
  const address = cite.startsWith("mailto:") ? cite.slice("mailto:".length) : cite;
  const decoded = Result.try(() => decodeURIComponent(address));
  return decoded.isOk() ? decoded.value : address;
};
var prepareClipboardTrackedRevisions = (root) => {
  const elements = Array.from(root.querySelectorAll("ins, del"));
  const revisionsByElement = new Map;
  for (const element of elements) {
    const type = element.tagName.toLowerCase() === "ins" ? "insertion" : "deletion";
    revisionsByElement.set(element, {
      type,
      revisionId: mintRevisionId(),
      author: authorFromClipboardRevision(element.getAttribute("cite")),
      date: element.getAttribute("datetime")
    });
  }
  const ancestorsByElement = new Map;
  for (const element of elements) {
    const revision = revisionsByElement.get(element);
    if (revision === undefined) {
      return panic("Clipboard revision map lost a parsed element");
    }
    const ancestors = [];
    let parent = element.parentElement;
    while (parent !== null && parent !== root) {
      const parentTag = parent.tagName.toLowerCase();
      const ancestor = revisionsByElement.get(parent);
      if (parentTag === "ins" || parentTag === "del") {
        if (ancestor === undefined) {
          return panic("Clipboard revision map lost an ancestor element");
        }
        ancestors.push({
          type: ancestor.type,
          revisionId: ancestor.revisionId,
          author: ancestor.author,
          ...ancestor.date === null ? {} : { date: ancestor.date },
          outerWrapperCount: 0
        });
      }
      parent = parent.parentElement;
    }
    ancestorsByElement.set(element, ancestors.toReversed());
  }
  for (const element of elements) {
    const revision = revisionsByElement.get(element);
    const ancestors = ancestorsByElement.get(element);
    if (revision === undefined || ancestors === undefined) {
      return panic("Clipboard revision preparation lost an element");
    }
    const span = root.ownerDocument.createElement("span");
    for (const attribute of CLIPBOARD_REVISION_ATTRIBUTES) {
      const value = element.getAttribute(attribute);
      if (value !== null)
        span.setAttribute(attribute, value);
    }
    const classes = (element.getAttribute("class") ?? "").split(/\s+/u).filter((className) => className.length > 0 && className !== "docx-insertion" && className !== "docx-deletion");
    classes.push(`docx-${revision.type}`);
    span.className = classes.join(" ");
    span.dataset["revisionId"] = String(revision.revisionId);
    span.dataset["author"] = revision.author;
    if (revision.date !== null)
      span.dataset["date"] = revision.date;
    if (ancestors.length > 0) {
      span.dataset["revisionAncestors"] = JSON.stringify(ancestors);
    }
    span.append(...Array.from(element.childNodes));
    element.replaceWith(span);
  }
};
export {
  authorFromClipboardRevision,
  prepareClipboardTrackedRevisions
};
