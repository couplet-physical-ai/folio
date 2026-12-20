// src/docx/notePropertiesParser.ts
import { narrowEnum, NumberFormatSchema } from "./parserEnums.js";
import { findChild, getAttribute, parseNumericAttribute } from "./xmlParser.js";
function parseNumberFormat(numFmtAttr) {
  return narrowEnum(numFmtAttr, NumberFormatSchema);
}
function parseFootnotePosition(posAttr) {
  switch (posAttr) {
    case "pageBottom":
      return "pageBottom";
    case "beneathText":
      return "beneathText";
    case "sectEnd":
      return "sectEnd";
    case "docEnd":
      return "docEnd";
    default:
      return;
  }
}
function parseEndnotePosition(posAttr) {
  switch (posAttr) {
    case "sectEnd":
      return "sectEnd";
    case "docEnd":
      return "docEnd";
    default:
      return;
  }
}
function parseNumberRestart(restartAttr) {
  switch (restartAttr) {
    case "continuous":
      return "continuous";
    case "eachSect":
      return "eachSect";
    case "eachPage":
      return "eachPage";
    default:
      return;
  }
}
function parseFootnoteProperties(element) {
  const props = {};
  if (!element) {
    return props;
  }
  const posEl = findChild(element, "w", "pos");
  if (posEl) {
    const position = parseFootnotePosition(getAttribute(posEl, "w", "val"));
    if (position !== undefined) {
      props.position = position;
    }
  }
  const numFmtEl = findChild(element, "w", "numFmt");
  if (numFmtEl) {
    const numFmt = parseNumberFormat(getAttribute(numFmtEl, "w", "val"));
    if (numFmt !== undefined) {
      props.numFmt = numFmt;
      const format = getAttribute(numFmtEl, "w", "format");
      if (format !== null) {
        props.numFmtFormat = format;
      }
    }
  }
  const numStartEl = findChild(element, "w", "numStart");
  if (numStartEl) {
    const numStart = parseNumericAttribute(numStartEl, "w", "val");
    if (numStart != null) {
      props.numStart = numStart;
    }
  }
  const numRestartEl = findChild(element, "w", "numRestart");
  if (numRestartEl) {
    const numRestart = parseNumberRestart(getAttribute(numRestartEl, "w", "val"));
    if (numRestart !== undefined) {
      props.numRestart = numRestart;
    }
  }
  return props;
}
function parseEndnoteProperties(element) {
  const props = {};
  if (!element) {
    return props;
  }
  const posEl = findChild(element, "w", "pos");
  if (posEl) {
    const position = parseEndnotePosition(getAttribute(posEl, "w", "val"));
    if (position !== undefined) {
      props.position = position;
    }
  }
  const numFmtEl = findChild(element, "w", "numFmt");
  if (numFmtEl) {
    const numFmt = parseNumberFormat(getAttribute(numFmtEl, "w", "val"));
    if (numFmt !== undefined) {
      props.numFmt = numFmt;
      const format = getAttribute(numFmtEl, "w", "format");
      if (format !== null) {
        props.numFmtFormat = format;
      }
    }
  }
  const numStartEl = findChild(element, "w", "numStart");
  if (numStartEl) {
    const numStart = parseNumericAttribute(numStartEl, "w", "val");
    if (numStart != null) {
      props.numStart = numStart;
    }
  }
  const numRestartEl = findChild(element, "w", "numRestart");
  if (numRestartEl) {
    const numRestart = parseNumberRestart(getAttribute(numRestartEl, "w", "val"));
    if (numRestart !== undefined) {
      props.numRestart = numRestart;
    }
  }
  return props;
}
export {
  parseEndnoteProperties,
  parseFootnoteProperties
};
