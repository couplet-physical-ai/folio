// src/docx/foldedListNumberFields.ts
var RANGE_MARKER_TYPES = new Set([
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "commentReference"
]);
var ZERO_WIDTH_TYPES = new Set([
  ...RANGE_MARKER_TYPES,
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd"
]);
var isListNumberGapMarker = (content) => RANGE_MARKER_TYPES.has(content.type);
var isZeroWidth = (content) => ZERO_WIDTH_TYPES.has(content.type) || content.type === "preservedInline" && content.text === "";
var isListNumberField = (content) => content.type === "complexField" && (content.fieldType === "LISTNUM" || content.instruction.trim().toUpperCase().startsWith("LISTNUM"));
var isTabOnlyRun = (content) => content.type === "run" && content.content.length === 1 && content.content[0]?.type === "tab";
var cachedListNumberText = (field) => {
  let text = "";
  for (const run of field.fieldResult) {
    for (const piece of run.content) {
      if (piece.type === "text") {
        text += piece.text;
      }
    }
  }
  return text;
};
var isRecord = (value) => typeof value === "object" && value !== null;
var isFoldedListNumber = (value) => {
  if (!isRecord(value)) {
    return false;
  }
  if (value["kind"] === "field") {
    const field = value["field"];
    return isRecord(field) && field["type"] === "complexField" && typeof field["instruction"] === "string" && Array.isArray(field["fieldCode"]) && Array.isArray(field["fieldResult"]);
  }
  if (value["kind"] === "tab") {
    const run = value["run"];
    return isRecord(run) && run["type"] === "run" && Array.isArray(run["content"]);
  }
  return false;
};
var foldedListNumberOf = (content) => content.type === "preservedInline" ? content.foldedListNumber : undefined;
var isFoldedListNumberCapture = (content) => foldedListNumberOf(content) !== undefined;
var foldListNumberFields = (content, sourceMarkupOf) => {
  const folded = [];
  const cached = [];
  let fieldCount = 0;
  let leading = true;
  let awaitingTab = false;
  for (const item of content) {
    if (isListNumberField(item)) {
      fieldCount += 1;
    }
    if (!leading) {
      folded.push(item);
      continue;
    }
    if (awaitingTab && RANGE_MARKER_TYPES.has(item.type)) {
      folded.push(item);
      continue;
    }
    if (awaitingTab) {
      awaitingTab = false;
      const tabMarkup = isTabOnlyRun(item) ? sourceMarkupOf(item) : undefined;
      if (isTabOnlyRun(item) && tabMarkup !== undefined) {
        folded.push({
          type: "preservedInline",
          xml: tabMarkup,
          text: "",
          foldedListNumber: { kind: "tab", run: item }
        });
        continue;
      }
    }
    if (isListNumberField(item)) {
      const markup = sourceMarkupOf(item);
      if (markup !== undefined) {
        folded.push({
          type: "preservedInline",
          xml: markup,
          text: "",
          foldedListNumber: { kind: "field", field: item }
        });
        const text = cachedListNumberText(item);
        if (text) {
          cached.push(text);
        }
        awaitingTab = true;
        continue;
      }
    }
    folded.push(item);
    leading = isZeroWidth(item);
  }
  return { content: folded, cached, fieldCount };
};
var isCapture = (item) => item?.kind === "field" || item?.kind === "tab";
var planListNumberFold = (items, markerShowsFields) => {
  const unmoved = items.map((_, index) => index);
  const none = {
    order: unmoved,
    hidden: new Set,
    suffix: undefined
  };
  const first = items.findIndex((item) => isCapture(item));
  if (!markerShowsFields || first === -1) {
    return none;
  }
  let order = unmoved;
  if (items.slice(0, first).some((item) => item.kind === "shown")) {
    let end = first + 1;
    for (let index = first + 1;index < items.length; index += 1) {
      const item = items[index];
      if (item?.kind === "shown") {
        break;
      }
      if (isCapture(item)) {
        end = index + 1;
      }
    }
    order = [
      ...unmoved.slice(first, end),
      ...unmoved.slice(0, first),
      ...unmoved.slice(end)
    ];
  }
  const hidden = new Set;
  const cached = [];
  let fieldAwaitsTab = false;
  for (const index of order) {
    const item = items[index];
    if (item?.kind === "hidden") {
      continue;
    }
    if (item?.kind === "field") {
      hidden.add(index);
      if (item.cached) {
        cached.push(item.cached);
      }
      fieldAwaitsTab = true;
      continue;
    }
    if (item?.kind === "tab" && fieldAwaitsTab) {
      hidden.add(index);
      fieldAwaitsTab = false;
      continue;
    }
    break;
  }
  return cached.length === 0 ? none : { order, hidden, suffix: cached.join(" ") };
};
var listMarkerFoldState = ({
  marker,
  template,
  isBullet,
  numbered
}) => {
  const tab = marker?.indexOf("\t") ?? -1;
  if (!marker || !numbered || isBullet || !template || template.includes("\t") || tab === -1) {
    return { showsFields: false, base: marker ?? "" };
  }
  return { showsFields: true, base: marker.slice(0, tab) };
};
var listMarkerWithFold = (state, suffix) => suffix === undefined ? state.base : `${state.base}	${suffix}`;
var foldItemOf = (content) => {
  const folded = foldedListNumberOf(content);
  if (folded) {
    return folded.kind === "field" ? { kind: "field", cached: cachedListNumberText(folded.field) } : { kind: "tab" };
  }
  return isZeroWidth(content) ? { kind: "hidden" } : { kind: "shown" };
};
var planParagraphListNumberFold = (content, showsFields) => planListNumberFold(content.map(foldItemOf), showsFields);
var unfoldedListNumberContent = (content) => {
  const folded = foldedListNumberOf(content);
  if (!folded) {
    return content;
  }
  return folded.kind === "field" ? folded.field : folded.run;
};
var isTrackedChange = (content) => content.type === "insertion" || content.type === "deletion" || content.type === "moveFrom" || content.type === "moveTo";
var withTrackedCapturesShown = (content) => {
  let changed = false;
  const next = content.map((item) => {
    if (!isTrackedChange(item)) {
      return item;
    }
    if (!item.content.some((child) => foldedListNumberOf(child) !== undefined)) {
      return item;
    }
    changed = true;
    return {
      ...item,
      content: item.content.map((child) => {
        const folded = foldedListNumberOf(child);
        if (!folded) {
          return child;
        }
        return structuredClone(folded.kind === "field" ? folded.field : folded.run);
      })
    };
  });
  return changed ? next : content;
};
var normalizeFoldedListNumbers = (paragraph) => {
  paragraph.content = withTrackedCapturesShown(paragraph.content);
  const rendering = paragraph.listRendering;
  const state = listMarkerFoldState({
    marker: rendering?.marker,
    template: rendering?.markerTemplate,
    isBullet: rendering?.isBullet === true,
    numbered: rendering !== undefined
  });
  const content = paragraph.content;
  if (!state.showsFields && !content.some(isFoldedListNumberCapture)) {
    return;
  }
  const plan = planParagraphListNumberFold(content, state.showsFields);
  const next = [];
  for (const index of plan.order) {
    const item = content[index];
    if (item === undefined) {
      continue;
    }
    next.push(plan.hidden.has(index) || !isFoldedListNumberCapture(item) ? item : structuredClone(unfoldedListNumberContent(item)));
  }
  paragraph.content = next;
  if (rendering && state.showsFields) {
    rendering.marker = listMarkerWithFold(state, plan.suffix);
  }
};
export {
  foldListNumberFields,
  foldedListNumberOf,
  isFoldedListNumber,
  isFoldedListNumberCapture,
  isListNumberField,
  isListNumberGapMarker,
  isTabOnlyRun,
  normalizeFoldedListNumbers,
  planListNumberFold,
  planParagraphListNumberFold,
  unfoldedListNumberContent
};
