// src/utils/runtimeJsonAsset.ts
var readRuntimeJsonAsset = async (url) => {
  if (url.protocol !== "file:") {
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`${url.href} answered ${response.status}`);
    return response.json();
  }
  const runtimeProcess = Reflect.get(globalThis, "process");
  if (typeof runtimeProcess !== "object" || runtimeProcess === null || !("getBuiltinModule" in runtimeProcess) || typeof runtimeProcess.getBuiltinModule !== "function") {
    throw new Error(`This runtime cannot read ${url.href}`);
  }
  const fs = runtimeProcess.getBuiltinModule("node:fs/promises");
  if (typeof fs !== "object" || fs === null || !("readFile" in fs) || typeof fs.readFile !== "function") {
    throw new Error(`This runtime cannot read ${url.href}`);
  }
  return JSON.parse(await fs.readFile(url, "utf8"));
};
export {
  readRuntimeJsonAsset
};
