// src/layout-painter/registry/modules/image.ts
import { renderImageFragment } from "../../renderImage.js";
var imageModule = {
  kind: "image",
  render({ fragment, block, measure, context, doc }) {
    return renderImageFragment(fragment, block, measure, context, {
      document: doc
    });
  }
};
export {
  imageModule
};
