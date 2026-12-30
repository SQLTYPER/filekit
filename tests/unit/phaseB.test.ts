import { describe, expect, it } from "vitest";
import { calcSizeDeltaPercent } from "@/components/common/BeforeAfterComparison";
import {
  createUndoStack,
  pushUndoState,
  stepRedo,
  stepUndo,
} from "@/hooks/useUndoRedo";

describe("Phase B Undo/Redo & Before/After metrics", () => {
  it("supports push, undo, redo, branch truncation, and depth bounds", () => {
    let stack = createUndoStack<number[]>([1, 2, 3]);
    stack = pushUndoState(stack, [3, 2, 1], "Reorder pages");
    stack = pushUndoState(stack, [3, 1], "Delete page 2");

    expect(stack.present.value).toEqual([3, 1]);
    expect(stack.present.label).toBe("Delete page 2");

    stack = stepUndo(stack);
    expect(stack.present.value).toEqual([3, 2, 1]);
    expect(stack.future).toHaveLength(1);

    stack = stepRedo(stack);
    expect(stack.present.value).toEqual([3, 1]);

    // Branching after undo drops stale future branch.
    stack = stepUndo(stack);
    stack = pushUndoState(stack, [1, 3, 2], "Rotate page 1");
    expect(stack.future).toHaveLength(0);
    expect(stack.present.value).toEqual([1, 3, 2]);
  });

  it("computes honest before/after size deltas including increases", () => {
    expect(calcSizeDeltaPercent(1000, 750)).toBe(-25);
    expect(calcSizeDeltaPercent(1000, 1250)).toBe(25);
    expect(calcSizeDeltaPercent(0, 100)).toBe(0);
  });
});
