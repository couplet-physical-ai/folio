// src/layout-engine/measure/tabCalculator.ts
var DEFAULT_TAB_INTERVAL_TWIPS = 720;
var TWIPS_PER_INCH = 1440;
var PIXELS_PER_INCH = 96;
var TAB_POSITION_EPSILON_TWIPS = 0.01;
var TAB_STOP_MATCH_TOLERANCE_TWIPS = 20;
function twipsToPixels(twips) {
  return twips / TWIPS_PER_INCH * PIXELS_PER_INCH;
}
function pixelsToTwips(pixels) {
  return pixels / PIXELS_PER_INCH * TWIPS_PER_INCH;
}
function computeTabStops(context) {
  const {
    explicitStops = [],
    defaultTabInterval = DEFAULT_TAB_INTERVAL_TWIPS,
    leftIndent = 0
  } = context;
  const tabInterval = Number.isFinite(defaultTabInterval) && defaultTabInterval >= TAB_STOP_MATCH_TOLERANCE_TWIPS ? defaultTabInterval : DEFAULT_TAB_INTERVAL_TWIPS;
  const validExplicitStops = explicitStops.filter((stop) => stop.val !== "clear" && stop.val !== "bar");
  const clearPositions = explicitStops.filter((stop) => stop.val === "clear").map((stop) => stop.pos);
  let maxExplicit = 0;
  for (const stop of validExplicitStops) {
    maxExplicit = Math.max(maxExplicit, stop.pos);
  }
  const stops = explicitStops.filter((stop) => stop.val !== "clear");
  const hasLeftIndentClear = clearPositions.some((p) => Math.abs(p - leftIndent) < TAB_STOP_MATCH_TOLERANCE_TWIPS);
  const addsImplicitLeftIndent = leftIndent > 0 && !hasLeftIndentClear && !validExplicitStops.some((stop) => stop.pos <= leftIndent);
  if (addsImplicitLeftIndent) {
    stops.push({
      val: "start",
      pos: leftIndent,
      leader: "none"
    });
  }
  const searchStart = Math.max(maxExplicit, leftIndent);
  let pos = Math.floor(searchStart / tabInterval) * tabInterval;
  const limitPos = leftIndent + 14400;
  while (pos < limitPos) {
    pos += tabInterval;
    let hasExplicitStop = false;
    for (const stop of stops) {
      if (Math.abs(stop.pos - pos) < TAB_STOP_MATCH_TOLERANCE_TWIPS) {
        hasExplicitStop = true;
        break;
      }
    }
    let hasClearStop = false;
    for (const clearPos of clearPositions) {
      if (Math.abs(clearPos - pos) < TAB_STOP_MATCH_TOLERANCE_TWIPS) {
        hasClearStop = true;
        break;
      }
    }
    const isAtLeftIndent = addsImplicitLeftIndent && Math.abs(pos - leftIndent) < TAB_STOP_MATCH_TOLERANCE_TWIPS;
    if (!hasExplicitStop && !hasClearStop && !isAtLeftIndent) {
      stops.push({
        val: "start",
        pos,
        leader: "none"
      });
    }
  }
  return stops.toSorted((a, b) => a.pos - b.pos);
}
function calculateTabWidth(currentXPx, context, following = {}) {
  const { defaultTabInterval = DEFAULT_TAB_INTERVAL_TWIPS } = context;
  const currentXTwips = pixelsToTwips(currentXPx);
  const stops = computeTabStops(context);
  const nextStop = stops.find((stop) => stop.pos > currentXTwips + TAB_POSITION_EPSILON_TWIPS);
  if (!nextStop) {
    const defaultTabPx = twipsToPixels(defaultTabInterval);
    let tabWidth = defaultTabPx - currentXPx % defaultTabPx;
    if (tabWidth <= 0) {
      tabWidth = defaultTabPx;
    }
    return {
      width: tabWidth,
      alignment: "default"
    };
  }
  const nextStopPx = twipsToPixels(nextStop.pos);
  let width = nextStopPx - currentXPx;
  if (nextStop.val === "center") {
    width -= (following.followingWidth ?? 0) / 2;
  } else if (nextStop.val === "end") {
    width -= following.followingWidth ?? 0;
  } else if (nextStop.val === "decimal") {
    width -= following.decimalPrefixWidth ?? following.followingWidth ?? 0;
  } else if (nextStop.val === "bar") {
    return {
      width: 0,
      ...nextStop.leader !== undefined ? { leader: nextStop.leader } : {},
      alignment: "bar"
    };
  }
  if (width <= 0) {
    const defaultTabPx = twipsToPixels(defaultTabInterval);
    let fallbackWidth = defaultTabPx - currentXPx % defaultTabPx;
    if (fallbackWidth <= 0) {
      fallbackWidth = defaultTabPx;
    }
    return {
      width: fallbackWidth,
      alignment: "default"
    };
  }
  return {
    width,
    ...nextStop.leader !== undefined ? { leader: nextStop.leader } : {},
    alignment: nextStop.val,
    ...context.explicitStops?.includes(nextStop) === true ? { explicit: true } : {}
  };
}
function calculateSimpleTabWidth(currentXPx) {
  const defaultTabPx = twipsToPixels(DEFAULT_TAB_INTERVAL_TWIPS);
  let tabWidth = defaultTabPx - currentXPx % defaultTabPx;
  if (tabWidth < defaultTabPx / 4) {
    tabWidth += defaultTabPx;
  }
  return tabWidth;
}
export {
  DEFAULT_TAB_INTERVAL_TWIPS,
  PIXELS_PER_INCH,
  TWIPS_PER_INCH,
  calculateSimpleTabWidth,
  calculateTabWidth,
  computeTabStops,
  pixelsToTwips,
  twipsToPixels
};
