import { describe, expect, test } from "bun:test";

import type {
  CellBorderSpec,
  TableBlock,
  TableFragment,
  TableMeasure,
} from "../layout-engine/types";
import { testPageFields } from "./__tests__/testPageFields";
import { renderTableFragment } from "./renderTable";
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

/** Every band size the painter set, across and along its edge. */
const bands = (painted: Painted[]): string[] =>
  painted.flatMap((element) =>
    (element.style["backgroundSize"] ?? "")
      .split(",")
      .map((size) => size.trim())
      .filter(Boolean),
  );

const rules = (painted: Painted[]): Painted[] =>
  painted.filter((element) =>
    element.className.includes("layout-table-cell-centered-side-rule"),
  );

describe("table rules thinner than a device pixel on a screen", () => {
  test.each([false, true])(
    "paint a band of one device pixel at 1x, so a snapping engine keeps them (side rules on the grid: %p)",
    (grid) => {
      const painted = paint(1, grid);
      expect(bands(painted).length).toBeGreaterThan(0);
      for (const band of bands(painted)) {
        expect(band === "100% 1px" || band === "1px 100%").toBe(true);
      }
      expect(rules(painted).length).toBe(grid ? 3 : 0);
      // Each still centred on its grid line.
      expect(
        rules(painted).map((rule) => Number.parseFloat(rule.style["left"] ?? "") + 0.5),
      ).toEqual(grid ? [0, 100.5, 201] : []);
      for (const rule of rules(painted)) {
        expect(rule.style["width"]).toBe("1px");
      }
    },
  );

  test.each([false, true])(
    "keep their own width where a device pixel is thinner than they are (side rules on the grid: %p)",
    (grid) => {
      const painted = paint(2, grid);
      for (const band of bands(painted)) {
        expect(band.split(" ")).toContain(`${2 / 3}px`);
      }
      expect(rules(painted).length).toBe(grid ? 3 : 0);
      for (const rule of rules(painted)) {
        expect(rule.style["width"]).toBe(`${2 / 3}px`);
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
});
