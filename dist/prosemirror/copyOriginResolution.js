// src/prosemirror/copyOriginResolution.ts
import { panic } from "better-result";
import {
  acceptCopyOriginAncestors,
  rejectCopyOriginAncestors
} from "@stll/docx-core/ops";
import { expectBookmarkBoundaryAttrs } from "./bookmarkBoundaryAttrs.js";
import { expectMoveRangeBoundaryAttrs } from "./moveRangeBoundaryAttrs.js";
import { expectRangeAnchorAttrs } from "./rangeAnchorAttrs.js";
import { trackedRevisionPathOf } from "./trackedRevisionPath.js";
var isTrackedChangeMark = (mark) => mark.type.name === "insertion" || mark.type.name === "deletion";
var isAddedLayer = (layer) => layer.type === "insertion" || layer.type === "moveTo";
var sameRevisionLayer = (left, right) => left.type === right.type && left.revisionId === right.revisionId;
var sameOrigins = (left, right) => left === right || left !== undefined && right !== undefined && left.length === right.length && left.every((ordinal, index) => ordinal === right[index]);
var trackedRevisionPathForBoundary = (node) => {
  const paths = node.marks.filter(isTrackedChangeMark).map(trackedRevisionPathOf);
  const path = paths.toSorted((left, right) => right.length - left.length).at(0);
  if (path === undefined)
    return [];
  if (paths.some((candidate) => candidate.length > path.length || candidate.some((layer, index) => path[index] === undefined || !sameRevisionLayer(layer, path[index])))) {
    return panic("A copied boundary carries conflicting tracked revision paths.");
  }
  return path;
};
var copyOriginBoundaryOf = (node) => {
  if (node.type.name === "bookmarkBoundary" || node.type.name === "blockBookmarkBoundary") {
    return {
      kind: "bookmark",
      origins: expectBookmarkBoundaryAttrs(node).copyOriginAncestors
    };
  }
  if (node.type.name === "moveRangeBoundary" || node.type.name === "blockMoveRangeBoundary") {
    return {
      kind: "move",
      origins: expectMoveRangeBoundaryAttrs(node).copyOriginAncestors
    };
  }
  return;
};
var withCopyOriginAncestors = ({
  node,
  boundary,
  origins
}) => {
  if (boundary.kind === "bookmark") {
    return node.type.create({
      ...node.attrs,
      copyOriginAncestors: origins ?? null
    }, node.content, node.marks);
  }
  const marker = expectMoveRangeBoundaryAttrs(node);
  const { copyOriginAncestors: _previousOrigins, ...withoutOrigins } = marker;
  return node.type.create({
    ...node.attrs,
    marker: origins === undefined ? withoutOrigins : { ...withoutOrigins, copyOriginAncestors: origins }
  }, node.content, node.marks);
};
var movePairOf = (node) => {
  const { markers } = expectRangeAnchorAttrs(node);
  if (markers.every((marker) => marker.type === "commentRangeStart" || marker.type === "commentRangeEnd"))
    return null;
  const start = markers.at(0);
  const end = markers.at(1);
  if (markers.length === 2 && (start?.type === "moveFromRangeStart" && end?.type === "moveFromRangeEnd" || start?.type === "moveToRangeStart" && end?.type === "moveToRangeEnd"))
    return { start, end };
  return panic("A move range atom must own one matching pair.");
};
var withRangeAnchorCopyOrigins = ({
  node,
  startOrigins,
  endOrigins
}) => {
  const pair = movePairOf(node);
  if (pair === null)
    return node;
  const { start, end } = pair;
  return node.type.create({
    ...node.attrs,
    markers: [
      markerWithCopyOrigin(start, startOrigins),
      markerWithCopyOrigin(end, endOrigins)
    ]
  }, node.content, node.marks);
};
var markerWithCopyOrigin = (marker, origins) => {
  const { copyOriginAncestors: _previousOrigins, ...withoutOrigins } = marker;
  return origins === undefined ? withoutOrigins : { ...withoutOrigins, copyOriginAncestors: origins };
};
var moveRangeNodeFor = (node, marker) => {
  const type = node.type.schema.nodes["moveRangeBoundary"];
  if (type === undefined)
    return panic("A move range boundary node is missing.");
  return type.create({ marker }, null, node.marks);
};
var copyOriginAfterResolution = ({
  origins,
  path,
  selection
}) => {
  if (origins === undefined)
    return { type: "retain" };
  const addedLayers = path.filter(isAddedLayer);
  if (addedLayers.length === 0 || origins.some((ordinal) => ordinal >= addedLayers.length)) {
    return panic("A copied boundary has no matching added-revision ancestry.");
  }
  if (selection.mode === "accept") {
    let copyOriginAncestors = origins;
    for (let index = path.length - 1;index >= 0; index -= 1) {
      const layer = path[index];
      if (layer === undefined || !isAddedLayer(layer) || !selection.resolves(layer.revisionId))
        continue;
      const acceptedOrdinal = path.slice(index + 1).filter((descendant) => isAddedLayer(descendant) && !selection.resolves(descendant.revisionId)).length;
      copyOriginAncestors = acceptCopyOriginAncestors(copyOriginAncestors, acceptedOrdinal);
    }
    if (sameOrigins(copyOriginAncestors, origins)) {
      return { type: "retain", copyOriginAncestors: origins };
    }
    return copyOriginAncestors === undefined ? { type: "retain" } : { type: "retain", copyOriginAncestors };
  }
  const selectedOwnerIndex = path.findIndex((layer) => isAddedLayer(layer) && selection.resolves(layer.revisionId));
  if (selectedOwnerIndex < 0) {
    return { type: "retain", copyOriginAncestors: origins };
  }
  const removedAddedAncestors = path.slice(selectedOwnerIndex).filter(isAddedLayer).length;
  return rejectCopyOriginAncestors(origins, removedAddedAncestors);
};
var copyOriginBoundaryAfterResolution = (node, selection) => {
  if (node.type.name === "rangeAnchor") {
    const pair = movePairOf(node);
    if (pair === null)
      return node;
    const { start, end } = pair;
    const path = trackedRevisionPathForBoundary(node);
    const startResult = copyOriginAfterResolution({
      origins: start.copyOriginAncestors,
      path,
      selection
    });
    const endResult = copyOriginAfterResolution({
      origins: end.copyOriginAncestors,
      path,
      selection
    });
    if (startResult.type === "drop") {
      if (endResult.type === "drop")
        return null;
      return moveRangeNodeFor(node, markerWithCopyOrigin(end, endResult.copyOriginAncestors));
    }
    if (endResult.type === "drop") {
      return moveRangeNodeFor(node, markerWithCopyOrigin(start, startResult.copyOriginAncestors));
    }
    if (sameOrigins(start.copyOriginAncestors, startResult.copyOriginAncestors) && sameOrigins(end.copyOriginAncestors, endResult.copyOriginAncestors)) {
      return node;
    }
    return withRangeAnchorCopyOrigins({
      node,
      startOrigins: startResult.copyOriginAncestors,
      endOrigins: endResult.copyOriginAncestors
    });
  }
  const boundary = copyOriginBoundaryOf(node);
  if (boundary === undefined || boundary.origins === undefined)
    return node;
  const path = trackedRevisionPathForBoundary(node);
  const result = copyOriginAfterResolution({
    origins: boundary.origins,
    path,
    selection
  });
  if (result.type === "retain" && sameOrigins(result.copyOriginAncestors, boundary.origins)) {
    return node;
  }
  return result.type === "drop" ? null : withCopyOriginAncestors({
    node,
    boundary,
    origins: result.copyOriginAncestors
  });
};
var copyOriginBoundaryAfterRemovingAddedAncestors = (node) => {
  if (node.type.name === "rangeAnchor") {
    const pair = movePairOf(node);
    if (pair === null)
      return node;
    const { start, end } = pair;
    const addedAncestors = trackedRevisionPathForBoundary(node).filter(isAddedLayer).length;
    const remove = (origins) => {
      if (origins?.some((ordinal) => ordinal >= addedAncestors)) {
        return panic("A copied boundary has no matching removed ancestry.");
      }
      return rejectCopyOriginAncestors(origins, addedAncestors);
    };
    const startResult = remove(start.copyOriginAncestors);
    const endResult = remove(end.copyOriginAncestors);
    if (startResult.type === "drop") {
      if (endResult.type === "drop")
        return null;
      return moveRangeNodeFor(node, markerWithCopyOrigin(end, endResult.copyOriginAncestors));
    }
    if (endResult.type === "drop") {
      return moveRangeNodeFor(node, markerWithCopyOrigin(start, startResult.copyOriginAncestors));
    }
    if (sameOrigins(start.copyOriginAncestors, startResult.copyOriginAncestors) && sameOrigins(end.copyOriginAncestors, endResult.copyOriginAncestors)) {
      return node;
    }
    return withRangeAnchorCopyOrigins({
      node,
      startOrigins: startResult.copyOriginAncestors,
      endOrigins: endResult.copyOriginAncestors
    });
  }
  const boundary = copyOriginBoundaryOf(node);
  if (boundary === undefined || boundary.origins === undefined)
    return node;
  const removedAddedAncestors = trackedRevisionPathForBoundary(node).filter(isAddedLayer).length;
  if (boundary.origins.some((ordinal) => ordinal >= removedAddedAncestors)) {
    return panic("A copied boundary has no matching removed ancestry.");
  }
  const result = rejectCopyOriginAncestors(boundary.origins, removedAddedAncestors);
  if (result.type === "retain" && sameOrigins(result.copyOriginAncestors, boundary.origins)) {
    return node;
  }
  return result.type === "drop" ? null : withCopyOriginAncestors({
    node,
    boundary,
    origins: result.copyOriginAncestors
  });
};
var copyOriginBoundaryAttrsAfterResolution = ({
  source,
  current,
  baseAttrs,
  selection
}) => {
  const resolved = copyOriginBoundaryAfterResolution(source, selection);
  if (resolved === null)
    return null;
  const boundary = copyOriginBoundaryOf(source);
  if (boundary === undefined) {
    if (source.type.name === "rangeAnchor" && resolved.type.name === "rangeAnchor" && resolved !== source) {
      return {
        ...baseAttrs,
        markers: expectRangeAnchorAttrs(resolved).markers
      };
    }
    if (source.type.name === "rangeAnchor" && resolved.type.name !== "rangeAnchor") {
      return panic("A resolved point range changed shape outside subtree removal.");
    }
    return baseAttrs;
  }
  if (boundary.origins === undefined) {
    return baseAttrs;
  }
  if (boundary.kind === "bookmark") {
    return {
      ...baseAttrs,
      copyOriginAncestors: resolved.attrs["copyOriginAncestors"]
    };
  }
  const baseNode = current.type.create(baseAttrs, current.content, current.marks);
  const currentMarker = expectMoveRangeBoundaryAttrs(baseNode);
  const resolvedMarker = expectMoveRangeBoundaryAttrs(resolved);
  const { copyOriginAncestors: _currentOrigins, ...markerWithoutOrigins } = currentMarker;
  return {
    ...baseAttrs,
    marker: resolvedMarker.copyOriginAncestors === undefined ? markerWithoutOrigins : {
      ...markerWithoutOrigins,
      copyOriginAncestors: resolvedMarker.copyOriginAncestors
    }
  };
};
export {
  copyOriginBoundaryAfterRemovingAddedAncestors,
  copyOriginBoundaryAfterResolution,
  copyOriginBoundaryAttrsAfterResolution
};
