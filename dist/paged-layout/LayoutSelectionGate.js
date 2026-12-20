// src/paged-layout/LayoutSelectionGate.ts
class LayoutSelectionGate {
  #stateSeq = 0;
  #renderSeq = 0;
  #layoutUpdating = false;
  #pendingRender = null;
  #renderCallbacks = new Set;
  setStateSeq(seq) {
    this.#stateSeq = seq;
  }
  incrementStateSeq() {
    return ++this.#stateSeq;
  }
  getStateSeq() {
    return this.#stateSeq;
  }
  getRenderSeq() {
    return this.#renderSeq;
  }
  onLayoutStart() {
    this.#layoutUpdating = true;
  }
  onLayoutComplete(seq) {
    this.#renderSeq = seq;
    this.#layoutUpdating = false;
    this.#tryRender();
  }
  isSafeToRender() {
    return !this.#layoutUpdating && this.#renderSeq >= this.#stateSeq;
  }
  requestRender() {
    if (this.isSafeToRender()) {
      this.#executeRender();
    } else {
      this.#pendingRender = () => this.#executeRender();
    }
  }
  onRender(callback) {
    this.#renderCallbacks.add(callback);
    return () => {
      this.#renderCallbacks.delete(callback);
    };
  }
  #tryRender() {
    if (this.#pendingRender && this.isSafeToRender()) {
      const render = this.#pendingRender;
      this.#pendingRender = null;
      render();
    }
  }
  #executeRender() {
    for (const callback of this.#renderCallbacks) {
      try {
        callback();
      } catch {}
    }
  }
  reset() {
    this.#stateSeq = 0;
    this.#renderSeq = 0;
    this.#layoutUpdating = false;
    this.#pendingRender = null;
  }
  getDebugInfo() {
    return {
      stateSeq: this.#stateSeq,
      renderSeq: this.#renderSeq,
      layoutUpdating: this.#layoutUpdating,
      hasPendingRender: this.#pendingRender !== null,
      isSafe: this.isSafeToRender()
    };
  }
}
export {
  LayoutSelectionGate
};
