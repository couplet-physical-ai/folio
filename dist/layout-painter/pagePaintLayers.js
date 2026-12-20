// src/layout-painter/pagePaintLayers.ts
var LAYERS_BACK_TO_FRONT = [
  "background",
  "backBorder",
  "watermark",
  "headerFooter",
  "body",
  "frontBorder"
];
var PAGE_PAINT_LAYERS = LAYERS_BACK_TO_FRONT;
var isOtherThanBody = (layer) => layer !== "body";
var BODY_RANK = PAGE_PAINT_LAYERS.indexOf("body");
var PAGE_LAYERS_UNDER_BODY = PAGE_PAINT_LAYERS.slice(0, BODY_RANK).filter(isOtherThanBody);
var PAGE_LAYERS_OVER_BODY = PAGE_PAINT_LAYERS.slice(BODY_RANK + 1).filter(isOtherThanBody);
var PAGE_LAYER_DATA_KEY = "pageLayer";
var hasDataset = (child) => "dataset" in child;
var layerRankOf = (child) => {
  const layer = hasDataset(child) ? child.dataset[PAGE_LAYER_DATA_KEY] : undefined;
  return PAGE_PAINT_LAYERS.findIndex((candidate) => candidate === layer);
};
function appendPageLayers(pageEl, elementsByLayer) {
  for (const layer of PAGE_PAINT_LAYERS) {
    for (const element of elementsByLayer[layer] ?? []) {
      element.dataset[PAGE_LAYER_DATA_KEY] = layer;
      pageEl.append(element);
    }
  }
}
function insertPageLayer(pageEl, layer, element) {
  element.dataset[PAGE_LAYER_DATA_KEY] = layer;
  const rank = PAGE_PAINT_LAYERS.indexOf(layer);
  const next = Array.from(pageEl.children).find((child) => child !== element && layerRankOf(child) > rank);
  pageEl.insertBefore(element, next ?? null);
}
export {
  PAGE_LAYERS_OVER_BODY,
  PAGE_LAYERS_UNDER_BODY,
  PAGE_PAINT_LAYERS,
  appendPageLayers,
  insertPageLayer
};
