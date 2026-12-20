// src/display-list/pageResourceOwnership.ts
import { panic } from "better-result";
var objectUrlsByElement = new WeakMap;
var objectUrlReferences = new Map;
var retainObjectUrl = (element, url) => {
  const urls = objectUrlsByElement.get(element) ?? [];
  urls.push(url);
  objectUrlsByElement.set(element, urls);
  objectUrlReferences.set(url, (objectUrlReferences.get(url) ?? 0) + 1);
};
var releaseDisplayPageResources = (root) => {
  const pending = [root];
  const urlsToRelease = [];
  while (pending.length > 0) {
    const element = pending.pop();
    if (!element)
      continue;
    const ownedUrls = objectUrlsByElement.get(element) ?? [];
    for (const url of ownedUrls)
      urlsToRelease.push(url);
    objectUrlsByElement.delete(element);
    for (const child of Array.from(element.children))
      pending.push(child);
  }
  for (const url of urlsToRelease) {
    const references = objectUrlReferences.get(url);
    if (references === undefined || references < 1) {
      panic(`releaseDisplayPageResources: object URL ${url} has no owner`);
    }
    if (references === 1) {
      objectUrlReferences.delete(url);
      if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(url);
      }
    } else {
      objectUrlReferences.set(url, references - 1);
    }
  }
};
export {
  releaseDisplayPageResources,
  retainObjectUrl
};
