// src/display-list/editor/displayListPagePainter.ts
import { panic } from "better-result";
import { createDisplayListBuilder } from "../build/buildDisplayList.js";
import { renderDisplayPageToDom } from "../dom/renderDisplayListToDom.js";
var indexByPageNumber = (layout) => new Map(layout.pages.map((page, index) => [page.number, index]));
var createDisplayListPagePainter = (options) => {
  const { doc, ...build } = options;
  const builder = createDisplayListBuilder(build);
  const indexOf = indexByPageNumber(build.layout);
  const paintPage = ({ page }) => {
    const index = indexOf.get(page.number);
    if (index === undefined) {
      return null;
    }
    const displayPage = builder.pageAt(index);
    if (displayPage === undefined) {
      panic(`display list page ${String(index)} is indexed but absent`);
    }
    const { fonts, images } = builder.snapshot();
    return renderDisplayPageToDom(displayPage, {
      doc,
      fonts,
      images,
      pageIndex: index
    });
  };
  return { paintPage, list: builder.snapshot };
};
export {
  createDisplayListPagePainter
};
