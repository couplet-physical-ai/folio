// src/controller/headerFooterEditorManager.ts
import { EditorState } from "prosemirror-state";
import { EditorView } from "prosemirror-view";
import { OP_STORIES } from "@stll/docx-core/ops";
import { CanonicalSessionError } from "../canonical/canonicalSession.js";
import {
  createNativeNavigationPlugin,
  createNativeSelectionRefreshPlugin
} from "../prosemirror/nativeSelection.js";
import { createDocumentNumberingPlugin } from "../prosemirror/plugins/documentNumbering.js";
import { createDocumentStyleContextPlugin } from "../prosemirror/plugins/documentStyles.js";
import {
  CANONICAL_CONDITION
} from "../types/canonicalCapabilities.js";
import {
  readModel
} from "../types/documentModel.js";
import {
  createCanonicalStoryEditor,
  refreshCanonicalStoryView
} from "./canonicalStoryEditor.js";
var createEditorView = (mountNode, props) => new EditorView(mountNode, props);
var enumerateHeaderFooterParts = ({
  headers,
  footers
}) => {
  const parts = [];
  if (headers) {
    for (const rId of headers.keys()) {
      parts.push({ kind: "header", rId });
    }
  }
  if (footers) {
    for (const rId of footers.keys()) {
      if (!headers?.has(rId)) {
        parts.push({ kind: "footer", rId });
      }
    }
  }
  return parts;
};
var enumerateDocumentHeaderFooterParts = (document) => {
  if (!document?.package) {
    return [];
  }
  return enumerateHeaderFooterParts({
    headers: document.package.headers,
    footers: document.package.footers
  });
};
var resolveHeaderFooter = (document, { kind, rId }) => {
  const parts = kind === "header" ? document?.package.headers : document?.package.footers;
  return parts?.get(rId) ?? null;
};
var createHeaderFooterEditorManager = (deps) => {
  const mounted = new Map;
  const destroyMounted = (part) => {
    part.view.destroy();
    part.mountNode.remove();
  };
  const destroy = () => {
    for (const part of mounted.values()) {
      destroyMounted(part);
    }
    mounted.clear();
  };
  const sync = () => {
    const host = deps.getHost();
    if (!host) {
      return;
    }
    const getReadOnly = deps.getReadOnly;
    if (getReadOnly) {
      const readOnly = getReadOnly();
      for (const part of mounted.values()) {
        const expectedEditable = !readOnly;
        if (part.view.editable === expectedEditable) {
          continue;
        }
        part.view.setProps({
          editable: () => !getReadOnly()
        });
      }
    }
    if (!deps.getCanonicalApi?.()?.getCanonicalStoryProjection(OP_STORIES.MAIN))
      return;
    const owned = deps.readCanonicalDocument();
    const document = owned && readModel(owned);
    const styles = deps.getStyles();
    const numbering = document?.package.numbering;
    const wanted = new Map(enumerateDocumentHeaderFooterParts(document).map((part) => [part.rId, part]));
    for (const [rId, part] of mounted) {
      if (wanted.has(rId)) {
        continue;
      }
      destroyMounted(part);
      mounted.delete(rId);
    }
    for (const part of wanted.values()) {
      if (!resolveHeaderFooter(document, part)) {
        continue;
      }
      const existing = mounted.get(part.rId);
      if (existing) {
        if (existing.mountNode.parentElement !== host) {
          host.append(existing.mountNode);
        }
        refreshCanonicalStoryView({
          view: existing.view,
          story: { kind: part.kind, rId: part.rId },
          api: deps.getCanonicalApi?.()
        });
        continue;
      }
      const canonical = createCanonicalStoryEditor({
        story: { kind: part.kind, rId: part.rId },
        getView: () => view,
        getApi: () => deps.getCanonicalApi?.() ?? null,
        onRefusal: deps.onSessionRefusal,
        onSelectionChange: () => deps.onTransaction?.({
          kind: part.kind,
          rId: part.rId,
          view,
          docChanged: false,
          selectionChanged: true
        })
      });
      const canonicalProjection = deps.getCanonicalApi?.()?.getCanonicalStoryProjection({ kind: part.kind, rId: part.rId });
      if (!canonicalProjection)
        continue;
      const mountNode = host.ownerDocument.createElement("div");
      mountNode.dataset["hfRId"] = part.rId;
      mountNode.dataset["hfKind"] = part.kind;
      host.append(mountNode);
      const view = (deps.createView ?? createEditorView)(mountNode, {
        ...canonical.props,
        editable: () => !(deps.getReadOnly?.() ?? false),
        state: EditorState.create({
          doc: canonicalProjection,
          plugins: [
            createDocumentNumberingPlugin(numbering),
            createDocumentStyleContextPlugin(styles),
            createNativeSelectionRefreshPlugin(),
            createNativeNavigationPlugin()
          ]
        }),
        dispatchTransaction(transaction) {
          if ((deps.getReadOnly?.() ?? false) && transaction.docChanged)
            return;
          canonical.dispatch(transaction);
        }
      });
      mounted.set(part.rId, {
        kind: part.kind,
        mountNode,
        rId: part.rId,
        view
      });
    }
  };
  return {
    destroy,
    getView: (rId) => mounted.get(rId)?.view ?? null,
    insertPageField: (rId, field) => {
      const part = mounted.get(rId);
      const api = deps.getCanonicalApi?.();
      if (!part || !api || deps.getReadOnly?.())
        return false;
      const inserted = api.insertField({ instruction: ` ${field} \\* MERGEFORMAT `, displayText: "1" }, { view: part.view, story: { kind: part.kind, rId } });
      if (inserted)
        part.view.focus();
      return inserted;
    },
    listSlots: () => [...mounted.values()].map(({ kind, rId }) => ({
      kind,
      rId
    })),
    snapshotDocument: () => {
      const canonical = deps.getCanonicalApi?.()?.getCanonicalDocument();
      if (canonical)
        return canonical;
      throw new CanonicalSessionError({
        ground: { condition: CANONICAL_CONDITION.notReady },
        reason: "refused",
        message: "Canonical story snapshot is unavailable."
      });
    },
    sync
  };
};
export {
  createHeaderFooterEditorManager,
  enumerateDocumentHeaderFooterParts,
  enumerateHeaderFooterParts
};
