import { describe, expect, test } from "bun:test";

import type {
  CellBorderSpec,
  TableBlock,
  TableFragment,
  TableMeasure,
} from "../layout-engine/types";
import { testPageFields } from "./__tests__/testPageFields";
import {
  renderTableFragment,
  TABLE_DEVICE_PIXEL_PROPERTY,
  tableDevicePixelStyle,
} from "./renderTable";
import type { RenderContext } from "./renderUtils";

/** An element whose document has a window, or none (`ratio` undefined). */
const fakeDocumentAt = (ratio: number | undefined): Document => {
  const ownerDocument =
    ratio === undefined ? null : { defaultView: { devicePixelRatio: ratio } };
  class FakeElement {
    className = "";
    dataset: Record<string, string> = {};
    style: Record<string, string> = {};
    children: FakeElement[] = [];
    ownerDocument = ownerDocument;

    append(...children: FakeElement[]): void {
      this.children.push(...children);
    }

    appendChild(child: FakeElement): FakeElement {
      this.children.push(child);
      return child;
    }

    getContext(): null {
      return null;
    }

    querySelectorAll(): FakeElement[] {
      return [];
    }
  }
  return {
    createElement: () => new FakeElement(),
    createTextNode: () => new FakeElement(),
  } as unknown as Document;
};

type Painted = {
  className: string;
  style: Record<string, string>;
  children: Painted[];
};

const all = (element: Painted): Painted[] => [
  element,
  ...element.children.flatMap(all),
];

const renderContext: RenderContext = {
  ...testPageFields(),
  section: "body",
};

/** Word's thinnest rule, `w:sz="4"`: half a point, two thirds of a pixel. */
const HAIRLINE: CellBorderSpec = {
  color: "#000000",
  style: "solid",
  width: 2 / 3,
};

/** `grid`: side rules centred on the grid lines, as Word draws a collapsed table. */
const paint = (ratio: number | undefined, grid = false): Painted[] => {
  const cell = (id: string) => ({
    id,
    blocks: [{ kind: "paragraph" as const, id: `${id}-p`, runs: [] }],
    borders: {
      top: HAIRLINE,
      bottom: HAIRLINE,
      left: HAIRLINE,
      right: HAIRLINE,
    },
  });
  const block: TableBlock = {
    kind: "table",
    id: "table",
    columnWidths: [100.5, 100.5],
    rows: [{ id: "row", cells: [cell("a"), cell("b")] }],
    ...(grid ? { sideBorderAlignment: "gridCenter" as const } : {}),
  };
  const measuredCell = {
    blocks: [{ kind: "paragraph" as const, lines: [], totalHeight: 25.33 }],
    height: 25.33,
    width: 100.5,
  };
  const measure: TableMeasure = {
    kind: "table",
    rows: [{ cells: [measuredCell, measuredCell], height: 25.33 }],
    columnWidths: [100.5, 100.5],
    totalHeight: 25.33,
    totalWidth: 201,
  };
  const fragment: TableFragment = {
    kind: "table",
    blockId: "table",
    x: 0,
    y: 0,
    width: 201,
    height: 25.33,
    fromRow: 0,
    toRow: 1,
  };
  return all(
    renderTableFragment(fragment, block, measure, renderContext, {
      document: fakeDocumentAt(ratio),
    }) as unknown as Painted,
  );
};

/** Background layers: split on top-level commas, a size holding `max(…, var(…, …))`. */
const layers = (value: string): string[] => {
  const found: string[] = [];
  let depth = 0;
  let start = 0;
  for (const [index, char] of [...value].entries()) {
    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) {
      found.push(value.slice(start, index));
      start = index + 1;
    }
  }
  found.push(value.slice(start));
  return found;
};

/** Every band size the painter set, across and along its edge. */
const bands = (painted: Painted[]): string[] =>
  painted.flatMap((element) =>
    layers(element.style["backgroundSize"] ?? "")
      .map((size) => size.trim())
      .filter(Boolean),
  );

const rules = (painted: Painted[]): Painted[] =>
  painted.filter((element) =>
    element.className.includes("layout-table-cell-centered-side-rule"),
  );

/** One device pixel, or the adapter's zoom-aware value when it sets one. */
const devicePixel = (ratio: number) =>
  `var(${TABLE_DEVICE_PIXEL_PROPERTY}, ${1 / ratio}px)`;

describe("table rules thinner than a device pixel on a screen", () => {
  test.each([1, 2])(
    "paint at least one device pixel at any zoom at %px",
    (ratio) => {
      for (const grid of [false, true]) {
        const painted = paint(ratio, grid);
        const shown = `max(${2 / 3}px, ${devicePixel(ratio)})`;
        expect(bands(painted).length).toBeGreaterThan(0);
        for (const band of bands(painted)) {
          expect([`100% ${shown}`, `${shown} 100%`]).toContain(band);
        }
        expect(rules(painted).length).toBe(grid ? 3 : 0);
        for (const rule of rules(painted)) {
          expect(rule.style["width"]).toBe(shown);
        }
        // Each centred on its grid line and kept inside the row, so the
        // table's clip leaves the outer edges, the last column's right one
        // included.
        expect(rules(painted).map((rule) => rule.style["left"])).toEqual(
          grid
            ? [0, 100.5, 201].map(
                (edge) =>
                  `clamp(0px, calc(${edge}px - ${shown} / 2), calc(201px - ${shown}))`,
              )
            : [],
        );
      }
    },
  );

  test("keep their own width outside a window, as the display list strokes them", () => {
    for (const band of bands(paint(undefined, true))) {
      expect(band.split(" ")).toContain(`${2 / 3}px`);
    }
    for (const rule of rules(paint(undefined, true))) {
      expect(rule.style["width"]).toBe(`${2 / 3}px`);
    }
  });

  test("the adapter's style is one device pixel under the zoom's scale", () => {
    expect(tableDevicePixelStyle(0.5, 2)).toEqual({
      [TABLE_DEVICE_PIXEL_PROPERTY]: "1px",
    });
    expect(tableDevicePixelStyle(0.4, 1)).toEqual({
      [TABLE_DEVICE_PIXEL_PROPERTY]: "2.5px",
    });
  });
});
