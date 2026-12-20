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
const paint = (
  ratio: number | undefined,
  grid = false,
  rowHeights: readonly number[] = [25.33],
): Painted[] => {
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
    rows: rowHeights.map((_, row) => ({
      id: `row-${row}`,
      cells: [cell(`a${row}`), cell(`b${row}`)],
    })),
    ...(grid ? { sideBorderAlignment: "gridCenter" as const } : {}),
  };
  const measuredCell = (height: number) => ({
    blocks: [{ kind: "paragraph" as const, lines: [], totalHeight: height }],
    height,
    width: 100.5,
  });
  const totalHeight = rowHeights.reduce((sum, height) => sum + height, 0);
  const measure: TableMeasure = {
    kind: "table",
    rows: rowHeights.map((height) => ({
      cells: [measuredCell(height), measuredCell(height)],
      height,
    })),
    columnWidths: [100.5, 100.5],
    totalHeight,
    totalWidth: 201,
  };
  const fragment: TableFragment = {
    kind: "table",
    blockId: "table",
    x: 0,
    y: 0,
    width: 201,
    height: totalHeight,
    fromRow: 0,
    toRow: rowHeights.length,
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

  test("the adapter's style is whole device pixels covering one under the zoom's scale", () => {
    expect(tableDevicePixelStyle(1, 1)).toEqual({
      [TABLE_DEVICE_PIXEL_PROPERTY]: "1px",
    });
    expect(tableDevicePixelStyle(0.5, 2)).toEqual({
      [TABLE_DEVICE_PIXEL_PROPERTY]: "1px",
    });
    expect(tableDevicePixelStyle(0.4, 1)).toEqual({
      [TABLE_DEVICE_PIXEL_PROPERTY]: "3px",
    });
    expect(tableDevicePixelStyle(0.46, 2)).toEqual({
      [TABLE_DEVICE_PIXEL_PROPERTY]: "1.5px",
    });
    expect(tableDevicePixelStyle(1 / 3, 3)).toEqual({
      [TABLE_DEVICE_PIXEL_PROPERTY]: "1px",
    });
    expect(tableDevicePixelStyle(1.5, 1)).toEqual({
      [TABLE_DEVICE_PIXEL_PROPERTY]: "1px",
    });
  });

  /**
   * The CSS pixels WebKit keeps of a band `size` wide that starts at `offset`:
   * it rounds both edges to device pixels of the unscaled page before the
   * zoom's scale (`offset` steps by 1/64, its layout unit).
   */
  const snapped = (offset: number, size: number, ratio: number): number =>
    (Math.round((offset + size) * ratio) - Math.round(offset * ratio)) / ratio;

  test.each([1, 2, 3])(
    "a rule keeps a whole screen pixel through the engine's snapping at zooms 0.4 to 1.5 at %px",
    (ratio) => {
      for (const zoom of [
        0.4, 0.42, 0.45, 0.46, 0.5, 0.6, 0.75, 0.9, 1, 1.1, 1.25, 1.5,
      ]) {
        const property = Number.parseFloat(
          tableDevicePixelStyle(zoom, ratio)[TABLE_DEVICE_PIXEL_PROPERTY],
        );
        // What `max(2/3px, var(--folio-device-px))` computes.
        const band = Math.max(HAIRLINE.width ?? 0, property);
        for (let step = 0; step < 128; step += 1) {
          const screen = snapped(40 + step / 64, band, ratio) * zoom * ratio;
          // Under one screen pixel, both edges can round to the same one and
          // the rule is gone (a row's bottom rule at fit-width on a phone).
          expect(screen).toBeGreaterThanOrEqual(1 - 1e-9);
        }
        // The fewest whole units that do: one fewer is under a screen pixel.
        expect((property * ratio - 1) * zoom).toBeLessThan(1);
      }
    },
  );

  test("the first row's top rule, the last row's bottom rule and both outer side rules stay inside the table's clip", () => {
    const heights = [25.333333, 24.666667, 24.666667, 24.666667];
    const total = heights.reduce((sum, height) => sum + height, 0);
    for (const grid of [false, true]) {
      const painted = paint(1, grid, heights);
      const [table] = painted;
      // Clipped without being a scroll container: a scrolled table moved its
      // rules and lost the first row's top one.
      expect(table?.style["overflow"]).toBe("clip");
      expect(table?.style["height"]).toBe(`${total}px`);
      const rows = painted.filter(
        (element) => element.className === "layout-table-row",
      );
      expect(rows.length).toBe(heights.length);
      const edges = (row: Painted | undefined) => ({
        top: Number.parseFloat(row?.style["top"] ?? "NaN"),
        bottom:
          Number.parseFloat(row?.style["top"] ?? "NaN") +
          Number.parseFloat(row?.style["height"] ?? "NaN"),
      });
      expect(edges(rows[0]).top).toBe(0);
      expect(edges(rows.at(-1)).bottom).toBeLessThanOrEqual(total + 1e-9);
      const cellsOf = (row: Painted | undefined) =>
        (row?.children ?? []).filter(
          (element) => element.className === "layout-table-cell",
        );
      // Every cell of the first row paints its top rule and every cell of the
      // last row its bottom rule, at the cell's own edge inside its box.
      const positions = (cell: Painted) =>
        layers(cell.style["backgroundPosition"] ?? "").map((p) => p.trim());
      expect(cellsOf(rows[0]).length).toBe(2);
      for (const cell of cellsOf(rows[0])) {
        expect(positions(cell)).toContain("top");
      }
      expect(cellsOf(rows.at(-1)).length).toBe(2);
      for (const cell of cellsOf(rows.at(-1))) {
        expect(positions(cell)).toContain("bottom");
        expect(cell.style["top"]).toBe("0px");
        expect(cell.style["height"]).toBe(`${heights.at(-1)}px`);
      }
      // The outer side rules: the first column's left one clamped at the
      // table's left edge, the last column's right one inside its right edge.
      for (const row of rows) {
        const sides = rules(row.children);
        expect(sides.length).toBe(grid ? 3 : 0);
        if (grid) {
          expect(sides[0]?.style["left"]).toStartWith("clamp(0px, calc(0px - ");
          expect(sides.at(-1)?.style["left"]).toEndWith(
            `calc(201px - ${sides.at(-1)?.style["width"]}))`,
          );
        }
      }
    }
  });
});
