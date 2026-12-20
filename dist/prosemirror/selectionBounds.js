// src/prosemirror/selectionBounds.ts
var selectionBounds = ({
  ranges
}) => {
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const { $from, $to } of ranges) {
    from = Math.min(from, $from.pos);
    to = Math.max(to, $to.pos);
  }
  return Number.isFinite(from) ? { from, to } : { from: 0, to: 0 };
};
export {
  selectionBounds
};
