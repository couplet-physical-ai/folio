// src/prosemirror/plugins/contentControlWidgets.ts
import { Plugin } from "prosemirror-state";
import {
  ContentControlBoundError,
  ContentControlLockedError,
  ContentControlTypeError
} from "../../content-controls/index.js";
import { readPaintedContentControlKey } from "../../utils/paintedPositions.js";
import {
  findBlockSdtMatch,
  setContentControlValueCommand
} from "../commands/contentControls.js";
import { executeEditorCommand } from "../executeEditorCommand.js";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
import { selectLockedInlineControl } from "./lockedControlKeyHandling.js";
var contentControlWidgetsPluginKey = createPluginKeyOwner("contentControlWidgets");
var CONTENT_CONTROL_WIDGET_EVENT_NAME = "folio:content-control-widget";
var SDT_DATASET_KEY = {
  checked: "sdtChecked",
  listItems: "sdtListItems",
  tag: "sdtTag",
  type: "sdtType"
};
var SDT_TYPE = {
  checkbox: "checkbox",
  comboBox: "comboBox",
  date: "date",
  dropdown: "dropdown"
};
var SDT_TYPE_SELECTOR = "[data-sdt-type]";
var findClosest = (target, selector) => {
  if (typeof target !== "object" || target === null || !("closest" in target) || typeof target.closest !== "function") {
    return null;
  }
  return target.closest(selector);
};
var isContentControlWidgetElement = (value) => {
  if (typeof value !== "object" || value === null || !("dataset" in value) || typeof value.dataset !== "object" || value.dataset === null || !("getBoundingClientRect" in value) || typeof value.getBoundingClientRect !== "function") {
    return false;
  }
  return true;
};
var findSdtAncestor = (target) => {
  const candidate = findClosest(target, SDT_TYPE_SELECTOR);
  return isContentControlWidgetElement(candidate) ? candidate : null;
};
var handleContentControlWidgetClick = ({
  event,
  onEvent,
  view
}) => {
  const anchor = findSdtAncestor(event.target);
  if (!anchor) {
    return false;
  }
  const tag = anchor.dataset[SDT_DATASET_KEY.tag] ?? "";
  const sdtType = anchor.dataset[SDT_DATASET_KEY.type];
  const pmPosRaw = readPaintedContentControlKey(anchor);
  const pmPos = pmPosRaw ? Number.parseInt(pmPosRaw, 10) : Number.NaN;
  if (!sdtType || Number.isNaN(pmPos)) {
    return false;
  }
  try {
    if (sdtType === SDT_TYPE.checkbox) {
      const current = anchor.dataset[SDT_DATASET_KEY.checked] === "true";
      const handled = executeEditorCommand(view, setContentControlValueCommand(pmPos, {
        kind: SDT_TYPE.checkbox,
        checked: !current
      }));
      if (handled || findBlockSdtMatch(view.state.doc, { pmPos }) !== null) {
        event.preventDefault();
        return true;
      }
    } else if (sdtType === SDT_TYPE.dropdown || sdtType === SDT_TYPE.comboBox) {
      const refusal = lockRefusalFor(view, pmPos);
      if (refusal) {
        onEvent({
          kind: "refused",
          tag,
          pmPos,
          sdtType,
          anchor,
          error: refusal
        });
        event.preventDefault();
        return true;
      }
      onEvent({
        kind: "dropdownOpen",
        tag,
        pmPos,
        sdtType,
        anchor,
        listItemsJson: anchor.dataset[SDT_DATASET_KEY.listItems]
      });
      event.preventDefault();
      return true;
    } else if (sdtType === SDT_TYPE.date) {
      const refusal = lockRefusalFor(view, pmPos);
      if (refusal) {
        onEvent({
          kind: "refused",
          tag,
          pmPos,
          sdtType,
          anchor,
          error: refusal
        });
        event.preventDefault();
        return true;
      }
      onEvent({
        kind: "datePick",
        tag,
        pmPos,
        anchor,
        currentValue: findBlockSdtMatch(view.state.doc, { pmPos })?.node.textContent
      });
      event.preventDefault();
      return true;
    }
  } catch (error) {
    if (error instanceof ContentControlLockedError || error instanceof ContentControlTypeError || error instanceof ContentControlBoundError) {
      onEvent({
        kind: "refused",
        tag,
        pmPos,
        sdtType,
        anchor,
        error
      });
      return true;
    }
    throw error;
  }
  return false;
};
function createContentControlWidgetsPlugin(onEvent = () => {
  return;
}) {
  const emit = (view, payload) => {
    onEvent(payload);
    view.dom.dispatchEvent(new CustomEvent(CONTENT_CONTROL_WIDGET_EVENT_NAME, {
      detail: payload,
      bubbles: true
    }));
  };
  return new Plugin({
    key: contentControlWidgetsPluginKey.createKey(),
    props: {
      handleKeyDown(view, event) {
        return selectLockedInlineControl(view, event);
      },
      handleDOMEvents: {
        click(view, event) {
          return handleContentControlWidgetClick({
            view,
            event,
            onEvent: (payload) => emit(view, payload)
          });
        }
      }
    },
    view() {
      return {};
    }
  });
}
var applyContentControlValue = (view, pmPos, input) => {
  if (!findBlockSdtMatch(view.state.doc, { pmPos })) {
    return false;
  }
  try {
    return executeEditorCommand(view, setContentControlValueCommand(pmPos, input));
  } catch (error) {
    if (error instanceof ContentControlLockedError || error instanceof ContentControlTypeError || error instanceof ContentControlBoundError) {
      return false;
    }
    throw error;
  }
};
function dispatchDropdownPick(view, pmPos, value) {
  return applyContentControlValue(view, pmPos, { kind: "dropdown", value });
}
function dispatchDatePick(view, pmPos, date) {
  return applyContentControlValue(view, pmPos, { kind: "date", date });
}
function lockRefusalFor(view, pmPos) {
  const match = findBlockSdtMatch(view.state.doc, { pmPos });
  if (!match) {
    return null;
  }
  const lock = match.node.attrs["lock"];
  if (lock !== "contentLocked" && lock !== "sdtContentLocked") {
    return null;
  }
  const tag = match.node.attrs["tag"];
  const alias = match.node.attrs["alias"];
  return new ContentControlLockedError({
    message: `Control "${tag ?? alias ?? "(unnamed)"}" has w:lock=${lock}.`,
    lock,
    ...typeof tag === "string" ? { tag } : {},
    ...typeof alias === "string" ? { alias } : {}
  });
}
export {
  CONTENT_CONTROL_WIDGET_EVENT_NAME,
  contentControlWidgetsPluginKey,
  createContentControlWidgetsPlugin,
  dispatchDatePick,
  dispatchDropdownPick,
  handleContentControlWidgetClick
};
