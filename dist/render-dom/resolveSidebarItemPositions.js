// src/render-dom/resolveSidebarItemPositions.ts
var MIN_CARD_GAP = 8;
var resolveSidebarItemPositions = ({
  items,
  anchorPositions,
  renderedDomContext,
  zoom,
  cardHeights,
  lastKnown
}) => {
  if (items.length === 0) {
    return [];
  }
  const containerOffset = renderedDomContext?.getContainerOffset();
  const positioned = [];
  for (const item of items) {
    let targetY;
    if (item.fixedY !== undefined) {
      targetY = item.fixedY * zoom;
    }
    if (targetY === undefined && item.anchorKey !== undefined) {
      const anchorY = anchorPositions.get(item.anchorKey);
      if (anchorY !== undefined) {
        targetY = anchorY * zoom;
      }
    }
    if (targetY === undefined && renderedDomContext && containerOffset) {
      const rect = renderedDomContext.getRectsForRange(item.anchorPos, item.anchorPos + 1).at(0);
      if (rect) {
        targetY = (rect.y + containerOffset.y) * zoom;
      }
    }
    if (targetY === undefined) {
      targetY = lastKnown.get(item.id);
    }
    if (targetY === undefined) {
      continue;
    }
    positioned.push({ item, targetY });
    lastKnown.set(item.id, targetY);
  }
  positioned.sort((left, right) => {
    const positionDifference = left.targetY - right.targetY;
    if (positionDifference !== 0) {
      return positionDifference;
    }
    return (left.item.priority ?? 0) - (right.item.priority ?? 0);
  });
  const resolved = [];
  let previousBottom = 0;
  for (const position of positioned) {
    const height = cardHeights.get(position.item.id) ?? position.item.estimatedHeight ?? 80;
    const y = Math.max(position.targetY, previousBottom + MIN_CARD_GAP);
    resolved.push({ item: position.item, y });
    previousBottom = y + height;
  }
  return resolved;
};
export {
  resolveSidebarItemPositions
};
