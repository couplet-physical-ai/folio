// src/pdf/objects.ts
import { panic } from "better-result";
import { deflateSync } from "node:zlib";
import { pdfQuantized } from "../display-list/primitives.js";
import {
  bytesToHex,
  encodeBinaryString,
  encodeUtf8,
  encodeUtf16BE
} from "../utils/textEncoding.js";
var MAX_ABS_NUMBER = 10000000000;
var SMALL_COEFFICIENT = 0.01;
var COEFFICIENT_DIGITS = 3;
var MIN_COEFFICIENT = 1e-9;
var formatNumber = (value) => {
  if (!Number.isFinite(value)) {
    panic(`PDF numbers must be finite, got ${String(value)}`);
  }
  if (Math.abs(value) > MAX_ABS_NUMBER) {
    panic(`PDF number out of range: ${String(value)}`);
  }
  return String(pdfQuantized(value));
};
var formatCoefficient = (value) => {
  const magnitude = Math.abs(value);
  if (!(magnitude >= MIN_COEFFICIENT && magnitude < SMALL_COEFFICIENT)) {
    return formatNumber(value);
  }
  const decimals = Math.ceil(-Math.log10(magnitude)) + COEFFICIENT_DIGITS;
  const trimmed = value.toFixed(decimals).replace(/0+$/u, "").replace(/\.$/u, "");
  return trimmed === "-0" ? "0" : trimmed;
};
var pdfNull = { kind: "null" };
var pdfBool = (value) => ({ kind: "bool", value });
var pdfNumber = (value) => ({
  kind: "number",
  value
});
var pdfName = (value) => ({ kind: "name", value });
var pdfAsciiString = (value) => ({
  kind: "asciiString",
  value
});
var pdfTextString = (value) => ({
  kind: "textString",
  value
});
var pdfHexString = (value) => ({
  kind: "hexString",
  value
});
var pdfArray = (items) => ({
  kind: "array",
  items
});
var pdfNumberArray = (values) => pdfArray(values.map(pdfNumber));
var pdfDict = (entries) => ({
  kind: "dict",
  entries: entries.filter((entry) => entry[1] !== undefined)
});
var pdfStream = (dict, data) => ({
  kind: "stream",
  dict,
  data
});
var DEFLATE_LEVEL = 9;
var deflateForPdf = (data) => {
  const deflated = deflateSync(data, { level: DEFLATE_LEVEL });
  return new Uint8Array(deflated.buffer, deflated.byteOffset, deflated.byteLength);
};
var pdfFlateStream = (entries, data) => pdfStream(pdfDict([...entries, ["Filter", pdfName("FlateDecode")]]), deflateForPdf(data));
var NAME_REGULAR = /^[A-Za-z0-9._\-+]$/u;
var encodeName = (value) => {
  let out = "/";
  for (const byte of encodeUtf8(value)) {
    const char = String.fromCharCode(byte);
    out += NAME_REGULAR.test(char) ? char : `#${byte.toString(16).padStart(2, "0").toUpperCase()}`;
  }
  return out;
};
var encodeAsciiString = (value) => {
  let out = "(";
  for (let index = 0;index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code > 255) {
      panic(`byte string carries a code point above 0xFF: ${value}`);
    }
    if (code === 40 || code === 41 || code === 92) {
      out += `\\${String.fromCharCode(code)}`;
    } else if (code < 32 || code > 126) {
      out += `\\${code.toString(8).padStart(3, "0")}`;
    } else {
      out += String.fromCharCode(code);
    }
  }
  return `${out})`;
};
var encodeTextString = (value) => `<FEFF${bytesToHex(encodeUtf16BE(value)).toUpperCase()}>`;
var createByteSink = () => {
  const chunks = [];
  let length = 0;
  const writeBytes = (bytes) => {
    chunks.push(bytes);
    length += bytes.length;
  };
  return {
    writeAscii: (text) => {
      writeBytes(encodeBinaryString(text));
    },
    writeBytes,
    offset: () => length,
    toBytes: () => {
      const out = new Uint8Array(length);
      let cursor = 0;
      for (const chunk of chunks) {
        out.set(chunk, cursor);
        cursor += chunk.length;
      }
      return out;
    }
  };
};
var serializeValue = (value) => {
  switch (value.kind) {
    case "null":
      return "null";
    case "bool":
      return value.value ? "true" : "false";
    case "number":
      return formatNumber(value.value);
    case "name":
      return encodeName(value.value);
    case "asciiString":
      return encodeAsciiString(value.value);
    case "textString":
      return encodeTextString(value.value);
    case "hexString":
      return `<${value.value}>`;
    case "array":
      return `[${value.items.map(serializeValue).join(" ")}]`;
    case "dict":
      return `<<${value.entries.map(([key, entry]) => `${encodeName(key)} ${serializeValue(entry)}`).join(" ")}>>`;
    case "stream":
      return panic("a stream must be an indirect object, not a nested value");
    case "ref":
      return `${String(value.id)} 0 R`;
    default: {
      const unreachable = value;
      return panic(`unhandled PDF value: ${JSON.stringify(unreachable)}`);
    }
  }
};
var PDF_HEADER = `%PDF-1.7
`;
var BINARY_MARKER = new Uint8Array([37, 226, 227, 207, 211, 10]);
var XREF_FREE_ENTRY = `0000000000 65535 f 
`;
var createPdfDocument = () => {
  const values = new Map;
  let nextId = 1;
  const allocate = () => {
    const ref = { kind: "ref", id: nextId };
    nextId += 1;
    return ref;
  };
  const define = (ref, value) => {
    if (values.has(ref.id)) {
      panic(`PDF object ${String(ref.id)} defined twice`);
    }
    values.set(ref.id, value);
  };
  const writeObject = (sink, id, value) => {
    sink.writeAscii(`${String(id)} 0 obj
`);
    if (value.kind === "stream") {
      const withLength = pdfDict([
        ...value.dict.entries,
        ["Length", pdfNumber(value.data.length)]
      ]);
      sink.writeAscii(`${serializeValue(withLength)}
stream
`);
      sink.writeBytes(value.data);
      sink.writeAscii(`
endstream`);
    } else {
      sink.writeAscii(serializeValue(value));
    }
    sink.writeAscii(`
endobj
`);
  };
  return {
    allocate,
    define,
    add: (value) => {
      const ref = allocate();
      define(ref, value);
      return ref;
    },
    serialize: ({ rootRef, infoRef, idHex }) => {
      const sink = createByteSink();
      sink.writeAscii(PDF_HEADER);
      sink.writeBytes(BINARY_MARKER);
      const offsets = new Map;
      for (let id = 1;id < nextId; id += 1) {
        const value = values.get(id);
        if (value === undefined) {
          panic(`PDF object ${String(id)} was allocated but never defined`);
        }
        offsets.set(id, sink.offset());
        writeObject(sink, id, value);
      }
      const xrefOffset = sink.offset();
      const digest = idHex(sink.toBytes());
      sink.writeAscii(`xref
0 ${String(nextId)}
`);
      sink.writeAscii(XREF_FREE_ENTRY);
      for (let id = 1;id < nextId; id += 1) {
        const offset = offsets.get(id) ?? panic(`missing offset for PDF object ${String(id)}`);
        sink.writeAscii(`${String(offset).padStart(10, "0")} 00000 n 
`);
      }
      const trailer = pdfDict([
        ["Size", pdfNumber(nextId)],
        ["Root", rootRef],
        ["Info", infoRef],
        ["ID", pdfArray([pdfHexString(digest), pdfHexString(digest)])]
      ]);
      sink.writeAscii(`trailer
${serializeValue(trailer)}
startxref
${String(xrefOffset)}
%%EOF
`);
      return sink.toBytes();
    }
  };
};
export {
  createPdfDocument,
  deflateForPdf,
  formatCoefficient,
  formatNumber,
  pdfArray,
  pdfAsciiString,
  pdfBool,
  pdfDict,
  pdfFlateStream,
  pdfHexString,
  pdfName,
  pdfNull,
  pdfNumber,
  pdfNumberArray,
  pdfStream,
  pdfTextString
};
