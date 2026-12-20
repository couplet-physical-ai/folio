// src/prosemirror/conversion/preservedSinkCarriers.ts
var SINK_ON_NODE_ATTRS = "carried-on-node-attrs";
var PRESERVED_SINK_CARRIERS = {
  table: SINK_ON_NODE_ATTRS,
  tableRow: SINK_ON_NODE_ATTRS
};
var hasSinkChildren = (preserved) => preserved !== undefined && (preserved.children?.length ?? 0) > 0;
export {
  PRESERVED_SINK_CARRIERS,
  SINK_ON_NODE_ATTRS,
  hasSinkChildren
};
