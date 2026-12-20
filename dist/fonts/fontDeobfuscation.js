// src/fonts/fontDeobfuscation.ts
var HEADER_LENGTH = 32;
var KEY_LENGTH = 16;
function fontKeyToReversedBytes(fontKey) {
  const hex = fontKey.replace(/[^0-9a-fA-F]/gu, "");
  if (hex.length !== KEY_LENGTH * 2) {
    return null;
  }
  const reversed = new Uint8Array(KEY_LENGTH);
  for (let i = 0;i < KEY_LENGTH; i++) {
    const byte = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) {
      return null;
    }
    reversed[KEY_LENGTH - 1 - i] = byte;
  }
  return reversed;
}
function isValidFontKey(fontKey) {
  if (!fontKey) {
    return false;
  }
  return fontKeyToReversedBytes(fontKey) !== null;
}
function deobfuscateFont(data, fontKey) {
  const key = fontKeyToReversedBytes(fontKey);
  if (!key) {
    throw new Error(`Invalid embedded-font key: "${fontKey}"`);
  }
  const out = new Uint8Array(data);
  const end = Math.min(HEADER_LENGTH, out.length);
  for (let i = 0;i < end; i++) {
    const source = out[i] ?? 0;
    const keyByte = key[i % KEY_LENGTH] ?? 0;
    out[i] = source ^ keyByte;
  }
  return out;
}
export {
  deobfuscateFont,
  isValidFontKey
};
