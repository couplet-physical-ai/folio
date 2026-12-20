// src/prosemirror/commands/contentControlsBlockFill.ts
import { headerFooterToProseDoc } from "../conversion/toProseDoc.js";
import { replaceBlockSdtChildrenForFill } from "./contentControls.js";
function blockContentToPMChildren(blocks) {
  const pmDoc = headerFooterToProseDoc(blocks);
  const out = [];
  for (let i = 0;i < pmDoc.childCount; i += 1) {
    out.push(pmDoc.child(i));
  }
  return out;
}
function setContentControlContentBlocksTr(state, filter, blocks, options = {}) {
  const children = blockContentToPMChildren(blocks);
  return replaceBlockSdtChildrenForFill(state, filter, children, options);
}
export {
  setContentControlContentBlocksTr
};
