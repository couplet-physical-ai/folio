// src/managers/HistoryManager.ts
import { Subscribable } from "./Subscribable.js";
var defaultHistoryIsEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
var classifyHistoryShortcut = (event) => {
  if (!event.ctrlKey && !event.metaKey) {
    return null;
  }
  const key = event.key.toLowerCase();
  if (key === "y") {
    return "redo";
  }
  if (key === "z") {
    return event.shiftKey ? "redo" : "undo";
  }
  return null;
};

class HistoryManager extends Subscribable {
  currentState;
  initialState;
  undoStack = [];
  redoStack = [];
  lastPushTime = 0;
  undoRedoActive = false;
  maxEntries;
  groupingInterval;
  isEqual;
  constructor(initialState, options = {}) {
    super({
      state: initialState,
      canUndo: false,
      canRedo: false,
      undoCount: 0,
      redoCount: 0
    });
    this.currentState = initialState;
    this.initialState = initialState;
    this.maxEntries = options.maxEntries ?? 100;
    this.groupingInterval = options.groupingInterval ?? 500;
    this.isEqual = options.isEqual ?? defaultHistoryIsEqual;
  }
  get state() {
    return this.currentState;
  }
  get isUndoRedoActive() {
    return this.undoRedoActive;
  }
  push(newState, description) {
    if (this.isEqual(this.currentState, newState)) {
      return;
    }
    if (this.undoRedoActive) {
      this.currentState = newState;
      this.emit();
      return;
    }
    const now = Date.now();
    const timeSinceLastPush = now - this.lastPushTime;
    if (timeSinceLastPush < this.groupingInterval && this.undoStack.length > 0) {
      const last = this.undoStack.at(-1);
      const desc = description || last?.description;
      this.undoStack[this.undoStack.length - 1] = {
        state: last?.state ?? this.currentState,
        timestamp: now,
        ...desc !== undefined ? { description: desc } : {}
      };
    } else {
      this.undoStack.push({
        state: this.currentState,
        timestamp: now,
        ...description !== undefined ? { description } : {}
      });
      if (this.undoStack.length > this.maxEntries) {
        this.undoStack = this.undoStack.slice(this.undoStack.length - this.maxEntries);
      }
    }
    this.redoStack = [];
    this.currentState = newState;
    this.lastPushTime = now;
    this.emit();
  }
  undo() {
    if (this.undoStack.length === 0) {
      return;
    }
    this.undoRedoActive = true;
    const prevEntry = this.undoStack.at(-1);
    if (!prevEntry) {
      return;
    }
    this.undoStack = this.undoStack.slice(0, -1);
    this.redoStack = [
      ...this.redoStack,
      { state: this.currentState, timestamp: Date.now() }
    ];
    this.currentState = prevEntry.state;
    this.emit();
    return prevEntry.state;
  }
  redo() {
    if (this.redoStack.length === 0) {
      return;
    }
    this.undoRedoActive = true;
    const nextEntry = this.redoStack.at(-1);
    if (!nextEntry) {
      return;
    }
    this.redoStack = this.redoStack.slice(0, -1);
    this.undoStack = [
      ...this.undoStack,
      { state: this.currentState, timestamp: Date.now() }
    ];
    this.currentState = nextEntry.state;
    this.emit();
    return nextEntry.state;
  }
  endUndoRedo() {
    this.undoRedoActive = false;
  }
  clear() {
    this.undoStack = [];
    this.redoStack = [];
    this.emit();
  }
  reset(newInitialState) {
    this.currentState = newInitialState ?? this.initialState;
    this.undoStack = [];
    this.redoStack = [];
    this.lastPushTime = 0;
    this.emit();
  }
  getUndoStack() {
    return [...this.undoStack];
  }
  getRedoStack() {
    return [...this.redoStack];
  }
  transformAll(fn) {
    this.currentState = fn(this.currentState);
    this.undoStack = this.undoStack.map((entry) => ({
      ...entry,
      state: fn(entry.state)
    }));
    this.redoStack = this.redoStack.map((entry) => ({
      ...entry,
      state: fn(entry.state)
    }));
    this.emit();
  }
  emit() {
    this.setSnapshot({
      state: this.currentState,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      undoCount: this.undoStack.length,
      redoCount: this.redoStack.length
    });
  }
}
export {
  HistoryManager,
  classifyHistoryShortcut,
  defaultHistoryIsEqual
};
