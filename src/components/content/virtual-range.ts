export interface VirtualRange { readonly start: number; readonly end: number; }

export function visibleRows(count: number, height: number, gap: number, viewport: number, offset: number, overscan: number): VirtualRange {
  const stride = height + gap;
  const total = Math.max(0, count * stride - gap);
  const top = Math.max(0, Math.min(offset, Math.max(0, total - viewport)));
  return {
    start: Math.max(0, Math.min(count, Math.floor(top / stride) - overscan)),
    end: Math.min(count, Math.ceil((top + viewport) / stride) + overscan)
  };
}

export interface VariableRows {
  readonly count: number;
  readonly total: number;
  top(index: number): number;
  height(index: number): number;
  itemHeight(index: number): number;
  visible(viewport: number, offset: number, overscan: number): VirtualRange;
}

export function createVariableRows<T>(
  items: readonly T[],
  columns: number,
  gap: number,
  getHeight: (item: T, index: number) => number
): VariableRows {
  const count = Math.ceil(items.length / columns);
  const offsets = new Float64Array(count + 1);
  const heights = new Float64Array(count);
  const itemHeights = new Float64Array(items.length);
  for (let row = 0; row < count; row++) {
    let height = 0;
    const end = Math.min(items.length, (row + 1) * columns);
    for (let index = row * columns; index < end; index++) {
      const value = getHeight(items[index]!, index);
      if (!Number.isFinite(value) || value <= 0) throw new RangeError("Item heights must be positive finite numbers");
      itemHeights[index] = value;
      height = Math.max(height, value);
    }
    heights[row] = height;
    const next = offsets[row]! + height + (row + 1 < count ? gap : 0);
    if (next > 16000000) throw new RangeError("Virtual collection exceeds its maximum scroll height");
    offsets[row + 1] = next;
  }
  const total = offsets[count]!;
  function lowerBound(value: number): number {
    let low = 0, high = count;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (offsets[mid]! < value) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  function upperBound(value: number): number {
    let low = 0, high = count;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (offsets[mid]! <= value) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  return {
    count, total,
    top: index => offsets[index]!,
    height: index => heights[index]!,
    itemHeight: index => itemHeights[index]!,
    visible(viewport, offset, overscan) {
      if (!count) return { start: 0, end: 0 };
      const top = Math.max(0, Math.min(offset, Math.max(0, total - viewport)));
      return {
        start: Math.max(0, upperBound(top) - 1 - overscan),
        end: Math.min(count, lowerBound(top + viewport) + overscan)
      };
    }
  };
}
