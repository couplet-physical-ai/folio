// src/layout-bridge/convert/headerFooterBodyClearance.ts
import { MIN_BODY_COLUMN_HEIGHT } from "../../layout-engine/paginator.js";
var pushedMargin = (authored, push, room) => push <= authored || room <= authored ? authored : Math.min(push, room);
var footerMargin = (authored, push, page) => page.top >= page.headerRoom ? authored : pushedMargin(authored, push, page.pageHeight - page.top - MIN_BODY_COLUMN_HEIGHT);
var bodyPush = ({
  height,
  marginPushBottom = height,
  bodyTopClearance = 0
}) => ({
  flowBottom: marginPushBottom,
  pageBottom: bodyTopClearance
});
var pushesBodyAlike = (before, after) => {
  const from = bodyPush(before);
  const to = bodyPush(after);
  return from.flowBottom === to.flowBottom && from.pageBottom === to.pageBottom;
};
function bodyMarginsClearHeaderFooter({
  authoredMargins,
  pageHeight,
  preparedHeader,
  preparedFooter
}) {
  const header = preparedHeader && bodyPush(preparedHeader);
  const headerPush = header ? Math.max((authoredMargins.header ?? 0) + header.flowBottom, header.pageBottom) : 0;
  const headerRoom = pageHeight - Math.abs(authoredMargins.bottom) - MIN_BODY_COLUMN_HEIGHT;
  const top = authoredMargins.top < 0 ? -authoredMargins.top : pushedMargin(authoredMargins.top, headerPush, headerRoom);
  const footerPush = preparedFooter ? (authoredMargins.footer ?? 0) + bodyPush(preparedFooter).flowBottom : 0;
  const bottom = authoredMargins.bottom < 0 ? -authoredMargins.bottom : footerMargin(authoredMargins.bottom, footerPush, {
    top,
    headerRoom,
    pageHeight
  });
  if (top === authoredMargins.top && bottom === authoredMargins.bottom) {
    return authoredMargins;
  }
  return { ...authoredMargins, top, bottom };
}
export {
  bodyMarginsClearHeaderFooter,
  pushesBodyAlike
};
