import { describe, expect, it } from "vitest";
import { createVariableRows, visibleRows } from "../../src/components/content/virtual-range.js";

describe("virtual row ranges", () => {
  it("bounds the rendered interval at both ends", () => {
    expect(visibleRows(1000, 20, 0, 100, 0, 2)).toEqual({ start: 0, end: 7 });
    expect(visibleRows(1000, 20, 0, 100, 10000, 2)).toEqual({ start: 498, end: 507 });
    expect(visibleRows(1000, 20, 0, 100, 20000, 2)).toEqual({ start: 993, end: 1000 });
    expect(visibleRows(0, 20, 0, 100, 0, 2)).toEqual({ start: 0, end: 0 });
  });
});

describe("variable row geometry", () => {
  it("indexes row offsets and uses the tallest item in each grid row", () => {
    const rows = createVariableRows([20, 40, 30, 10, 15], 2, 5, height => height);
    expect(rows.count).toBe(3);
    expect(rows.total).toBe(95);
    expect([rows.top(0), rows.top(1), rows.top(2)]).toEqual([0, 45, 80]);
    expect([rows.height(0), rows.height(1), rows.height(2)]).toEqual([40, 30, 15]);
    expect(rows.itemHeight(3)).toBe(10);
    expect(rows.visible(20, 45, 0)).toEqual({ start: 1, end: 2 });
    expect(rows.visible(20, 100, 0)).toEqual({ start: 1, end: 3 });
    expect(rows.visible(20, 45, 1)).toEqual({ start: 0, end: 3 });
  });
  it("handles boundaries, empty collections and invalid dimensions", () => {
    const rows = createVariableRows([10, 20, 30], 1, 0, x => x);
    expect(rows.visible(20, 10, 0)).toEqual({ start: 1, end: 2 });
    expect(rows.visible(100, 1000, 0)).toEqual({ start: 0, end: 3 });
    expect(createVariableRows([], 1, 0, () => 20).visible(100, 0, 3)).toEqual({ start: 0, end: 0 });
    expect(() => createVariableRows([0], 1, 0, x => x)).toThrow();
    expect(() => createVariableRows([NaN], 1, 0, x => x)).toThrow();
    expect(() => createVariableRows([16000001], 1, 0, x => x)).toThrow();
  });
});
