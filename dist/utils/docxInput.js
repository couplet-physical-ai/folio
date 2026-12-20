// src/utils/docxInput.ts
function toArrayBuffer(input) {
  if (input instanceof ArrayBuffer) {
    return Promise.resolve(input);
  }
  if (input instanceof Uint8Array) {
    if (input.buffer instanceof ArrayBuffer && input.byteOffset === 0 && input.byteLength === input.buffer.byteLength) {
      return Promise.resolve(input.buffer);
    }
    const copy = new ArrayBuffer(input.byteLength);
    new Uint8Array(copy).set(input);
    return Promise.resolve(copy);
  }
  if (input instanceof Blob) {
    return input.arrayBuffer();
  }
  return Promise.reject(new TypeError(`Unsupported DocxInput type: ${typeof input}`));
}
export {
  toArrayBuffer
};
