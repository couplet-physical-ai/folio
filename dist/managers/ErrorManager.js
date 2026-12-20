// src/managers/ErrorManager.ts
import { Subscribable } from "./Subscribable.js";

class ErrorManager extends Subscribable {
  notifications = [];
  idCounter = 0;
  timers = new Set;
  constructor() {
    super({ notifications: [] });
  }
  showError(message, details) {
    return this.addNotification(message, "error", details);
  }
  showWarning(message, details) {
    return this.addNotification(message, "warning", details);
  }
  showInfo(message, details) {
    return this.addNotification(message, "info", details);
  }
  dismiss(id) {
    this.notifications = this.notifications.map((n) => n.id === id ? { ...n, dismissed: true } : n);
    this.emitSnapshot();
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      this.notifications = this.notifications.filter((n) => n.id !== id);
      this.emitSnapshot();
    }, 300);
    this.timers.add(timer);
  }
  clearAll() {
    this.notifications = [];
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.emitSnapshot();
  }
  destroy() {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.notifications = [];
  }
  addNotification(message, severity, details) {
    const id = `error-${++this.idCounter}-${Date.now()}`;
    const notification = {
      id,
      message,
      severity,
      ...details !== undefined ? { details } : {},
      timestamp: Date.now()
    };
    this.notifications = [...this.notifications, notification];
    this.emitSnapshot();
    if (severity !== "error") {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        this.dismiss(id);
      }, 5000);
      this.timers.add(timer);
    }
    return id;
  }
  emitSnapshot() {
    this.setSnapshot({ notifications: this.notifications });
  }
}
export {
  ErrorManager
};
