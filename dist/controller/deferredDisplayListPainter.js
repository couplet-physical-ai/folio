// src/controller/deferredDisplayListPainter.ts
import { Result } from "better-result";
var painter;
var pending;
var loadPainter = () => {
  pending ??= Result.tryPromise({
    try: async () => {
      const { createDisplayListPagePainter } = await import("../display-list/editor/displayListPagePainter.js");
      painter = createDisplayListPagePainter;
      return painter;
    },
    catch: (cause) => new Error("Could not load the display-list painter.", { cause })
  }).then((result) => {
    if (result.isErr())
      pending = undefined;
    return result;
  });
  return pending;
};
var createDisplayListPainterLoader = ({
  onReady,
  onError
}) => {
  let waiting = false;
  return () => {
    if (painter)
      return painter;
    if (!waiting) {
      waiting = true;
      loadPainter().then((result) => {
        waiting = false;
        if (result.isOk())
          onReady();
        else
          onError(result.error);
        return;
      });
    }
    return;
  };
};
export {
  createDisplayListPainterLoader
};
