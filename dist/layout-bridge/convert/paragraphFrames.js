// src/layout-bridge/convert/paragraphFrames.ts
import {
  getParagraphFrame,
  markParagraphFrameTextBox
} from "../../layout-engine/paragraphFrame.js";
import { setTextBoxGroupId } from "../../layout-engine/textBoxGroup.js";
import { pixelsToEmu } from "../../utils/units.js";
var FRAME_PROPERTIES = [
  "width",
  "height",
  "hSpace",
  "vSpace",
  "hAnchor",
  "vAnchor",
  "x",
  "y",
  "xAlign",
  "yAlign",
  "wrap"
];
function framesEqual(left, right) {
  return FRAME_PROPERTIES.every((property) => left[property] === right[property]);
}
function horizontalRelativeTo(anchor) {
  if (anchor === "page" || anchor === "margin") {
    return anchor;
  }
  return "column";
}
function verticalRelativeTo(anchor) {
  if (anchor === "page" || anchor === "margin") {
    return anchor;
  }
  return "paragraph";
}
function framePosition(frame) {
  const horizontal = frame.x !== undefined || frame.xAlign !== undefined || frame.hAnchor !== undefined ? {
    relativeTo: horizontalRelativeTo(frame.hAnchor),
    ...frame.x !== undefined ? { posOffset: pixelsToEmu(frame.x) } : {},
    ...frame.xAlign !== undefined ? { align: frame.xAlign } : {}
  } : undefined;
  const verticalAlign = frame.yAlign === "inline" ? undefined : frame.yAlign;
  const vertical = frame.y !== undefined || verticalAlign !== undefined || frame.vAnchor !== undefined ? {
    relativeTo: verticalRelativeTo(frame.vAnchor),
    ...frame.y !== undefined ? { posOffset: pixelsToEmu(frame.y) } : {},
    ...verticalAlign !== undefined ? { align: verticalAlign } : {}
  } : undefined;
  if (horizontal === undefined && vertical === undefined) {
    return;
  }
  return {
    ...horizontal !== undefined ? { horizontal } : {},
    ...vertical !== undefined ? { vertical } : {}
  };
}
function frameWrapType(frame) {
  switch (frame.wrap) {
    case "notBeside":
      return "topAndBottom";
    case "none":
      return "inFront";
    case "through":
      return "through";
    case "tight":
      return "tight";
    case "around":
    case "auto":
    case undefined:
      return "square";
    default:
      frame.wrap;
      return "square";
  }
}
function toFrameTextBox(content, frame) {
  const first = content.at(0);
  const last = content.at(-1);
  const hasAuthoredWidth = frame.width !== undefined;
  const textBox = {
    kind: "textBox",
    id: `${String(first?.id)}:frame`,
    width: frame.width ?? 0,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
    content,
    displayMode: "float",
    wrapType: frameWrapType(frame),
    wrapText: "bothSides",
    distTop: frame.vSpace ?? 0,
    distBottom: frame.vSpace ?? 0,
    distLeft: frame.hSpace ?? 0,
    distRight: frame.hSpace ?? 0,
    ...first?.pmStart !== undefined ? { pmStart: first.pmStart } : {},
    ...last?.pmEnd !== undefined ? { pmEnd: last.pmEnd } : {}
  };
  if (!hasAuthoredWidth) {
    textBox.widthMode = "intrinsic";
    textBox.autoFit = "shape";
    textBox.textWrap = "none";
  }
  if (frame.height !== undefined) {
    textBox.height = frame.height;
  }
  const position = framePosition(frame);
  if (position !== undefined) {
    textBox.position = position;
  }
  markParagraphFrameTextBox(textBox);
  return textBox;
}
function groupParagraphFrames(blocks) {
  const grouped = [];
  let index = 0;
  let activeFrameSetId;
  while (index < blocks.length) {
    const block = blocks[index];
    if (block?.kind !== "paragraph") {
      if (block) {
        grouped.push(block);
      }
      activeFrameSetId = undefined;
      index += 1;
      continue;
    }
    const frame = getParagraphFrame(block);
    if (frame === undefined) {
      grouped.push(block);
      if (block.runs.length > 0 || activeFrameSetId === undefined || !hasFollowingParagraphFrame(blocks, index + 1)) {
        activeFrameSetId = undefined;
      }
      index += 1;
      continue;
    }
    activeFrameSetId ??= `paragraph-frame-${block.pmStart ?? block.id}`;
    const content = [];
    while (index < blocks.length) {
      const paragraph = blocks[index];
      if (paragraph?.kind !== "paragraph") {
        break;
      }
      const paragraphFrame = getParagraphFrame(paragraph);
      if (paragraphFrame === undefined || !framesEqual(frame, paragraphFrame)) {
        break;
      }
      content.push(paragraph);
      index += 1;
    }
    const textBox = toFrameTextBox(content, frame);
    setTextBoxGroupId(textBox, activeFrameSetId);
    grouped.push(textBox);
  }
  return grouped;
}
function hasFollowingParagraphFrame(blocks, startIndex) {
  for (let index = startIndex;index < blocks.length; index++) {
    const block = blocks[index];
    if (block?.kind !== "paragraph") {
      return false;
    }
    if (getParagraphFrame(block) !== undefined) {
      return true;
    }
    if (block.runs.length > 0) {
      return false;
    }
  }
  return false;
}
export {
  groupParagraphFrames
};
