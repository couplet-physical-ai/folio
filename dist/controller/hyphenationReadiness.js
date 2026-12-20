// src/controller/hyphenationReadiness.ts
import {
  requestHyphenationDictionary
} from "../layout-engine/measure/hyphenationDictionaries.js";
var createHyphenationReadiness = ({
  relayout,
  onError
}) => {
  let epoch = 0;
  const pending = new Set;
  const reported = new Set;
  const follow = async (dictionary) => {
    const startedIn = epoch;
    pending.add(dictionary);
    const settled = await requestHyphenationDictionary(dictionary);
    if (startedIn !== epoch) {
      return;
    }
    pending.delete(dictionary);
    switch (settled.status) {
      case "loaded":
        relayout();
        return;
      case "failed":
        if (!reported.has(dictionary)) {
          reported.add(dictionary);
          onError(settled.error);
        }
        return;
      default:
    }
  };
  return {
    track: (missing) => {
      for (const dictionary of missing) {
        if (!pending.has(dictionary)) {
          follow(dictionary);
        }
      }
    },
    cancel: () => {
      epoch += 1;
      pending.clear();
    }
  };
};
export {
  createHyphenationReadiness
};
