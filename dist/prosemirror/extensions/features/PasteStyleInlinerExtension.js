// src/prosemirror/extensions/features/PasteStyleInlinerExtension.ts
import { Plugin } from "prosemirror-state";
import { createExtension } from "../create.js";
import { Priority } from "../types.js";
import { prepareClipboardTrackedRevisions } from "./clipboardTrackedRevisions.js";
function parseStyleDeclarations(cssText) {
  const result = {};
  const declarations = cssText.split(";");
  for (const decl of declarations) {
    const trimmed = decl.trim();
    if (!trimmed) {
      continue;
    }
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) {
      continue;
    }
    const prop = trimmed.slice(0, colonIdx).trim();
    const value = trimmed.slice(colonIdx + 1).trim();
    if (prop && value) {
      result[prop] = value;
    }
  }
  return result;
}
function mergeStylesOntoElement(element, declarations) {
  const existingStyle = element.getAttribute("style") || "";
  const existingDeclarations = parseStyleDeclarations(existingStyle);
  for (const [prop, value] of Object.entries(declarations)) {
    if (!(prop in existingDeclarations)) {
      element.style.setProperty(prop, value);
    }
  }
}
function inlineStylesFromStyleBlocks(doc) {
  const styleElements = doc.querySelectorAll("style");
  if (styleElements.length === 0) {
    return;
  }
  const rulesWithSelectors = [];
  for (const styleEl of styleElements) {
    const cssText = styleEl.textContent || "";
    if (!cssText.trim()) {
      continue;
    }
    try {
      const tempStyle = doc.createElement("style");
      tempStyle.textContent = cssText;
      doc.head.append(tempStyle);
      const sheet = tempStyle.sheet;
      if (sheet) {
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSStyleRule) {
            const declarations = {};
            const style = rule.style;
            for (const prop of style) {
              declarations[prop] = style.getPropertyValue(prop);
            }
            if (Object.keys(declarations).length > 0) {
              rulesWithSelectors.push({
                selector: rule.selectorText,
                declarations
              });
            }
          }
        }
      }
      tempStyle.remove();
    } catch {
      let searchFrom = 0;
      while (searchFrom < cssText.length) {
        const open = cssText.indexOf("{", searchFrom);
        if (open === -1) {
          break;
        }
        const close = cssText.indexOf("}", open + 1);
        if (close === -1) {
          break;
        }
        const selector = cssText.slice(searchFrom, open).trim();
        const declarations = parseStyleDeclarations(cssText.slice(open + 1, close));
        if (Object.keys(declarations).length > 0) {
          rulesWithSelectors.push({ selector, declarations });
        }
        searchFrom = close + 1;
      }
    }
  }
  if (rulesWithSelectors.length === 0) {
    return;
  }
  for (const { selector, declarations } of rulesWithSelectors) {
    try {
      const matchingElements = doc.body.querySelectorAll(selector);
      for (const el of matchingElements) {
        if (el instanceof HTMLElement) {
          mergeStylesOntoElement(el, declarations);
        }
      }
    } catch {}
  }
}
function unwrapGoogleDocsStructuralB(doc) {
  const structuralBs = doc.body.querySelectorAll('b[id^="docs-internal-guid-"]');
  for (const b of structuralBs) {
    const parent = b.parentNode;
    if (!parent) {
      continue;
    }
    while (b.firstChild) {
      b.before(b.firstChild);
    }
    b.remove();
  }
}
function transformPastedHTML(html) {
  const hasStyleBlock = html.includes("<style");
  const hasGoogleDocsWrapper = html.includes("docs-internal-guid-");
  const hasTrackedRevision = /<(?:ins|del)(?:\s|\/?>)/iu.test(html);
  if (!hasStyleBlock && !hasGoogleDocsWrapper && !hasTrackedRevision) {
    return html;
  }
  try {
    const parser = new DOMParser;
    const doc = parser.parseFromString(html, "text/html");
    if (hasStyleBlock) {
      inlineStylesFromStyleBlocks(doc);
      const styleElements = doc.querySelectorAll("style");
      for (const el of styleElements) {
        el.remove();
      }
    }
    if (hasGoogleDocsWrapper) {
      unwrapGoogleDocsStructuralB(doc);
    }
    if (hasTrackedRevision) {
      prepareClipboardTrackedRevisions(doc.body);
    }
    return doc.body.innerHTML;
  } catch {
    return html;
  }
}
var PasteStyleInlinerExtension = createExtension({
  name: "pasteStyleInliner",
  priority: Priority.High,
  onSchemaReady() {
    const plugin = new Plugin({
      props: {
        transformPastedHTML(html) {
          return transformPastedHTML(html);
        }
      }
    });
    return { plugins: [plugin] };
  }
});
export {
  PasteStyleInlinerExtension,
  transformPastedHTML
};
