// src/controller/contentControlWidgetController.ts
import { ContentControlLockedError } from "../content-controls/errors.js";
import { Subscribable } from "../managers/Subscribable.js";
import {
  CONTENT_CONTROL_WIDGET_EVENT_NAME,
  dispatchDatePick,
  dispatchDropdownPick,
  handleContentControlWidgetClick
} from "../prosemirror/plugins/contentControlWidgets.js";
var contentControlRefusalMessageKey = (event) => event.error instanceof ContentControlLockedError ? "editor.contentLocked" : "editor.changeUnavailable";
var CLOSED_SNAPSHOT = { status: "closed" };
var PICKER_GAP_PX = 4;
var isListItem = (value) => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  if (!("displayText" in value) || !("value" in value)) {
    return false;
  }
  return typeof value.displayText === "string" && typeof value.value === "string";
};
var parseContentControlListItems = (raw) => {
  if (!raw) {
    return [];
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  const values = new Set;
  const items = [];
  for (const item of parsed) {
    if (!isListItem(item) || values.has(item.value))
      continue;
    values.add(item.value);
    items.push(item);
  }
  return items;
};
var pickerPosition = (event) => {
  const rect = event.anchor.getBoundingClientRect();
  return { x: rect.left, y: rect.bottom + PICKER_GAP_PX };
};
var isContentControlWidgetEvent = (value) => {
  if (typeof value !== "object" || value === null || !("kind" in value)) {
    return false;
  }
  if (!("tag" in value) || typeof value.tag !== "string" || !("pmPos" in value) || typeof value.pmPos !== "number" || !("anchor" in value) || typeof value.anchor !== "object" || value.anchor === null || !("getBoundingClientRect" in value.anchor) || typeof value.anchor.getBoundingClientRect !== "function") {
    return false;
  }
  if (value.kind === "dropdownOpen") {
    return "sdtType" in value && (value.sdtType === "dropdown" || value.sdtType === "comboBox") && "listItemsJson" in value && (value.listItemsJson === undefined || typeof value.listItemsJson === "string");
  }
  if (value.kind === "datePick") {
    return "currentValue" in value && (value.currentValue === undefined || typeof value.currentValue === "string");
  }
  return value.kind === "refused" && "sdtType" in value && "error" in value;
};

class ContentControlWidgetController extends Subscribable {
  options;
  view = null;
  viewDom = null;
  eventRoot = null;
  ownerWindow = null;
  constructor(options = {}) {
    super(CLOSED_SNAPSHOT);
    this.options = options;
  }
  bind(view, eventRoot = null) {
    if (this.view === view && this.eventRoot === eventRoot) {
      return;
    }
    this.unbindView();
    this.view = view;
    this.viewDom = view?.dom ?? null;
    this.eventRoot = eventRoot;
    this.viewDom?.addEventListener(CONTENT_CONTROL_WIDGET_EVENT_NAME, this.onDomEvent);
    this.eventRoot?.addEventListener("click", this.onPaintedClick);
  }
  handleWidgetEvent(event) {
    if (event.kind === "refused") {
      this.close();
      this.options.onRefused?.(event);
      return;
    }
    if (event.kind === "dropdownOpen") {
      this.open({
        status: "dropdown",
        items: parseContentControlListItems(event.listItemsJson),
        pmPos: event.pmPos,
        position: pickerPosition(event)
      });
      return;
    }
    this.open({
      status: "date",
      currentValue: event.currentValue ?? null,
      pmPos: event.pmPos,
      position: pickerPosition(event)
    });
  }
  pickDropdown(value) {
    const snapshot = this.getSnapshot();
    if (snapshot.status !== "dropdown" || !this.view) {
      return false;
    }
    const changed = dispatchDropdownPick(this.view, snapshot.pmPos, value);
    this.close();
    return changed;
  }
  pickDate(value) {
    const snapshot = this.getSnapshot();
    if (snapshot.status !== "date" || !this.view || value.length === 0) {
      return false;
    }
    const changed = dispatchDatePick(this.view, snapshot.pmPos, value);
    this.close();
    return changed;
  }
  close() {
    this.removeDismissListeners();
    if (this.getSnapshot().status !== "closed") {
      this.setSnapshot(CLOSED_SNAPSHOT);
    }
  }
  destroy() {
    this.unbindView();
    this.view = null;
  }
  onDomEvent = (event) => {
    if (!("detail" in event)) {
      return;
    }
    const detail = event.detail;
    if (isContentControlWidgetEvent(detail)) {
      this.handleWidgetEvent(detail);
    }
  };
  onPaintedClick = (event) => {
    if (!this.view || !isPaintedBodyClick(event.target)) {
      return;
    }
    handleContentControlWidgetClick({
      view: this.view,
      event,
      onEvent: (widgetEvent) => this.handleWidgetEvent(widgetEvent)
    });
  };
  onKeyDown = (event) => {
    if (event.key === "Escape") {
      this.close();
    }
  };
  onScroll = () => this.close();
  onPointerDown = () => this.close();
  open(snapshot) {
    this.removeDismissListeners();
    this.ownerWindow = this.viewDom?.ownerDocument.defaultView ?? null;
    this.ownerWindow?.addEventListener("keydown", this.onKeyDown);
    this.ownerWindow?.addEventListener("pointerdown", this.onPointerDown);
    this.ownerWindow?.addEventListener("scroll", this.onScroll, true);
    this.setSnapshot(snapshot);
  }
  removeDismissListeners() {
    this.ownerWindow?.removeEventListener("keydown", this.onKeyDown);
    this.ownerWindow?.removeEventListener("pointerdown", this.onPointerDown);
    this.ownerWindow?.removeEventListener("scroll", this.onScroll, true);
    this.ownerWindow = null;
  }
  unbindView() {
    this.close();
    this.viewDom?.removeEventListener(CONTENT_CONTROL_WIDGET_EVENT_NAME, this.onDomEvent);
    this.eventRoot?.removeEventListener("click", this.onPaintedClick);
    this.viewDom = null;
    this.eventRoot = null;
  }
}
var isPaintedBodyClick = (target) => {
  if (typeof target !== "object" || target === null || !("closest" in target) || typeof target.closest !== "function") {
    return false;
  }
  return target.closest(".layout-page-content") !== null;
};
export {
  ContentControlWidgetController,
  contentControlRefusalMessageKey,
  parseContentControlListItems
};
