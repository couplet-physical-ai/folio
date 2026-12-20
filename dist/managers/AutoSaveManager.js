// src/managers/AutoSaveManager.ts
import { encodeUtf8 } from "../utils/textEncoding.js";
import { Subscribable } from "./Subscribable.js";
import {
  decodeAutoSaveEnvelope,
  encodeAutoSaveDocument,
  encodeAutoSaveEnvelopeFromDocument
} from "./autoSaveCodec.js";
var DEFAULT_STORAGE_KEY = "docx-editor-autosave";
var DEFAULT_INTERVAL = 30000;
var DEFAULT_MAX_AGE = 24 * 60 * 60 * 1000;
var DEFAULT_DEBOUNCE_DELAY = 2000;
function isLocalStorageAvailable() {
  try {
    const testKey = "__docx_editor_test__";
    localStorage.setItem(testKey, "test");
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}
function serializeForStorage(document) {
  return encodeAutoSaveDocument(document);
}
function isStale(savedAt, maxAge) {
  const savedTime = new Date(savedAt).getTime();
  return Date.now() - savedTime > maxAge;
}

class AutoSaveManager extends Subscribable {
  storageKey;
  interval;
  maxAge;
  saveOnChange;
  debounceDelay;
  onSaveCallback;
  onErrorCallback;
  onRecoveryAvailableCallback;
  storageAvailable;
  currentDocument = null;
  lastSavedJson = null;
  intervalTimer = null;
  debounceTimer = null;
  status = "idle";
  lastSaveTime = null;
  hasRecoveryData = false;
  isEnabled;
  constructor(options = {}) {
    super({
      status: "idle",
      lastSaveTime: null,
      hasRecoveryData: false,
      isEnabled: true
    });
    this.storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;
    this.interval = options.interval ?? DEFAULT_INTERVAL;
    this.maxAge = options.maxAge ?? DEFAULT_MAX_AGE;
    this.saveOnChange = options.saveOnChange ?? true;
    this.debounceDelay = options.debounceDelay ?? DEFAULT_DEBOUNCE_DELAY;
    this.onSaveCallback = options.onSave;
    this.onErrorCallback = options.onError;
    this.onRecoveryAvailableCallback = options.onRecoveryAvailable;
    this.isEnabled = true;
    this.storageAvailable = isLocalStorageAvailable();
    this.checkRecoveryData();
  }
  onDocumentChanged(document) {
    this.currentDocument = document;
    if (this.isEnabled && this.saveOnChange && document && this.storageAvailable) {
      this.debounceSave();
    }
  }
  save() {
    if (!this.storageAvailable) {
      this.onErrorCallback?.(new Error("localStorage is not available"));
      return false;
    }
    const doc = this.currentDocument;
    if (!doc) {
      return false;
    }
    this.updateStatus("saving");
    try {
      const serialized = serializeForStorage(doc);
      if (serialized.json === this.lastSavedJson) {
        this.updateStatus("saved");
        return true;
      }
      this.persistToStorage(serialized);
      this.lastSavedJson = serialized.json;
      const saveTime = new Date;
      this.lastSaveTime = saveTime;
      this.updateStatus("saved");
      this.onSaveCallback?.(saveTime);
      return true;
    } catch (error) {
      this.updateStatus("error");
      this.onErrorCallback?.(error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }
  clear() {
    if (!this.storageAvailable) {
      return;
    }
    try {
      localStorage.removeItem(this.storageKey);
      this.hasRecoveryData = false;
      this.lastSavedJson = null;
      this.emitSnapshot();
    } catch (error) {
      this.onErrorCallback?.(error instanceof Error ? error : new Error(String(error)));
    }
  }
  getRecoveryData() {
    if (!this.storageAvailable) {
      return null;
    }
    const savedJson = localStorage.getItem(this.storageKey);
    if (!savedJson) {
      return null;
    }
    const savedData = decodeAutoSaveEnvelope(savedJson);
    if (!savedData) {
      return null;
    }
    if (isStale(savedData.savedAt, this.maxAge)) {
      this.clear();
      return null;
    }
    return savedData;
  }
  acceptRecovery() {
    const data = this.getRecoveryData();
    if (!data) {
      return null;
    }
    this.hasRecoveryData = false;
    this.emitSnapshot();
    return data.document;
  }
  dismissRecovery() {
    this.clear();
    this.hasRecoveryData = false;
    this.emitSnapshot();
  }
  enable() {
    this.isEnabled = true;
    this.startInterval();
    this.emitSnapshot();
  }
  disable() {
    this.isEnabled = false;
    this.stopTimers();
    this.emitSnapshot();
  }
  startInterval() {
    this.stopTimers();
    if (!this.isEnabled || !this.storageAvailable) {
      return;
    }
    this.intervalTimer = setInterval(() => {
      this.save();
    }, this.interval);
  }
  destroy() {
    this.stopTimers();
    if (this.isEnabled && this.currentDocument && this.storageAvailable) {
      try {
        this.persistToStorage(serializeForStorage(this.currentDocument));
      } catch (error) {
        this.onErrorCallback?.(error instanceof Error ? error : new Error(String(error)));
      }
    }
  }
  checkRecoveryData() {
    if (!this.storageAvailable) {
      return;
    }
    const data = this.getRecoveryData();
    if (data) {
      this.hasRecoveryData = true;
      this.emitSnapshot();
      this.onRecoveryAvailableCallback?.(data);
    }
  }
  persistToStorage(document) {
    localStorage.setItem(this.storageKey, encodeAutoSaveEnvelopeFromDocument(document, new Date().toISOString()));
  }
  debounceSave() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.save();
    }, this.debounceDelay);
  }
  stopTimers() {
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }
  updateStatus(status) {
    this.status = status;
    this.emitSnapshot();
  }
  emitSnapshot() {
    this.setSnapshot({
      status: this.status,
      lastSaveTime: this.lastSaveTime,
      hasRecoveryData: this.hasRecoveryData,
      isEnabled: this.isEnabled
    });
  }
}
function formatLastSaveTime(date) {
  if (!date) {
    return "Never";
  }
  const now = new Date;
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  if (diffSec < 10) {
    return "Just now";
  }
  if (diffSec < 60) {
    return `${diffSec} seconds ago`;
  }
  if (diffMin < 60) {
    return `${diffMin} minute${diffMin === 1 ? "" : "s"} ago`;
  }
  if (diffHour < 24) {
    return `${diffHour} hour${diffHour === 1 ? "" : "s"} ago`;
  }
  return date.toLocaleDateString();
}
function getAutoSaveStatusLabel(status) {
  const labels = {
    idle: "Ready",
    saving: "Saving...",
    saved: "Saved",
    error: "Save failed"
  };
  return labels[status];
}
function getAutoSaveStorageSize(storageKey = DEFAULT_STORAGE_KEY) {
  try {
    const data = localStorage.getItem(storageKey);
    if (!data) {
      return 0;
    }
    return encodeUtf8(data).byteLength;
  } catch {
    return 0;
  }
}
function formatStorageSize(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function isAutoSaveSupported() {
  return isLocalStorageAvailable();
}
export {
  AutoSaveManager,
  formatLastSaveTime,
  formatStorageSize,
  getAutoSaveStatusLabel,
  getAutoSaveStorageSize,
  isAutoSaveSupported
};
