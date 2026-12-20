// src/controller/canonicalInputTimer.ts
var CANONICAL_INPUT_TIMER_OWNER = "folio.canonical-input-timer";
var CANONICAL_COMPOSITION_FLUSH_DELAY_MS = 25;
var setCanonicalInputTimer = (callback, delay) => {
  const ownedCallback = () => callback();
  Object.defineProperty(ownedCallback, Symbol.for(CANONICAL_INPUT_TIMER_OWNER), { value: true });
  return setTimeout(ownedCallback, delay);
};
var afterCanonicalCompositionSettles = (view, retry) => {
  let timer;
  const schedule = () => {
    timer = setCanonicalInputTimer(retry, CANONICAL_COMPOSITION_FLUSH_DELAY_MS);
  };
  const onEnd = () => {
    view.dom.removeEventListener("compositionend", onEnd);
    schedule();
  };
  if (view.composing)
    view.dom.addEventListener("compositionend", onEnd);
  else
    schedule();
  return () => {
    view.dom.removeEventListener("compositionend", onEnd);
    if (timer !== undefined)
      clearTimeout(timer);
  };
};
export {
  CANONICAL_COMPOSITION_FLUSH_DELAY_MS,
  CANONICAL_INPUT_TIMER_OWNER,
  afterCanonicalCompositionSettles,
  setCanonicalInputTimer
};
