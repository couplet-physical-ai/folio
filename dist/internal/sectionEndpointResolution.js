// src/internal/sectionEndpointResolution.ts
import { panic } from "better-result";
var activeSectionEndpointRepacks = new WeakMap;
var snapshotAuthorization = (authorization) => {
  const removedReferences = Object.freeze(authorization.removedReferences.map((reference) => Object.freeze({ ...reference })));
  return Object.freeze({ ...authorization, removedReferences });
};
var withTrackedSectionEndpointRemoval = async ({
  document,
  resolution,
  repack
}) => {
  if (activeSectionEndpointRepacks.has(document)) {
    panic("A tracked section-endpoint repack is already active for this document");
  }
  const snapshot = snapshotAuthorization(resolution);
  activeSectionEndpointRepacks.set(document, {
    status: "available",
    authorization: snapshot
  });
  try {
    const result = await repack();
    if (activeSectionEndpointRepacks.get(document)?.status !== "consumed") {
      panic("Tracked section-endpoint repack did not consume its authorization");
    }
    return result;
  } finally {
    activeSectionEndpointRepacks.delete(document);
  }
};
var consumeTrackedSectionEndpointRemoval = (document) => {
  const active = activeSectionEndpointRepacks.get(document);
  if (!active || active.status === "consumed") {
    return null;
  }
  activeSectionEndpointRepacks.set(document, {
    status: "consumed",
    authorization: active.authorization
  });
  return active.authorization;
};
export {
  consumeTrackedSectionEndpointRemoval,
  withTrackedSectionEndpointRemoval
};
