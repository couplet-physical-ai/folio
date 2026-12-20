// src/display-list/build/regions.ts
var shiftedRegion = (region, offset) => ({
  ...region,
  from: region.from + offset,
  to: region.to + offset,
  children: region.children.map((child) => shiftedRegion(child, offset))
});
var createPageComposer = () => {
  const primitives = [];
  const roots = [];
  const open = [];
  const push = (added) => {
    primitives.push(...added);
  };
  const region = (descriptor, paint) => {
    const entry = {
      descriptor,
      from: primitives.length,
      children: []
    };
    open.push(entry);
    try {
      paint();
    } finally {
      open.pop();
    }
    const closed = {
      kind: descriptor.kind,
      rect: descriptor.rect,
      from: entry.from,
      to: primitives.length,
      children: entry.children,
      ...descriptor.model === undefined ? {} : { model: descriptor.model }
    };
    (open.at(-1)?.children ?? roots).push(closed);
  };
  const adopt = (painted) => {
    const offset = primitives.length;
    for (const primitive of painted.primitives())
      primitives.push(primitive);
    (open.at(-1)?.children ?? roots).push(...painted.regions().map((adopted) => shiftedRegion(adopted, offset)));
  };
  return {
    push,
    region,
    primitives: () => primitives,
    regions: () => roots,
    adopt
  };
};
var blockRegion = ({
  fragment,
  kind,
  context
}) => ({
  kind,
  rect: {
    xPx: fragment.x,
    yPx: fragment.y,
    widthPx: fragment.width,
    heightPx: fragment.height
  },
  model: {
    blockId: String(fragment.blockId),
    ...fragment.pmStart === undefined || fragment.pmEnd === undefined ? {} : {
      pmRange: {
        start: fragment.pmStart,
        end: fragment.pmEnd,
        story: context.story
      }
    }
  }
});
var storyBlockRegion = (options) => {
  const region = blockRegion(options);
  return {
    ...region,
    model: { ...region.model, story: options.context.story }
  };
};
export {
  blockRegion,
  createPageComposer,
  storyBlockRegion
};
