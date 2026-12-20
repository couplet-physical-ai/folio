// src/managers/Subscribable.ts
class Subscribable {
  listeners = new Set;
  snapshot;
  constructor(initialSnapshot) {
    this.snapshot = initialSnapshot;
  }
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.snapshot;
  setSnapshot(snapshot) {
    this.snapshot = snapshot;
    this.notify();
  }
  notify() {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
export {
  Subscribable
};
