import { expect, it } from "vite-plus/test";
import { draggedCoverPosition } from "./wiki-cover-position";

const frame = { width: 1000, height: 200 };
const image = { width: 1000, height: 600 }; // 400px can move

it("moves the focus opposite to the drag", () => {
  expect(draggedCoverPosition(50, 100, frame, image)).toBe(25);
  expect(draggedCoverPosition(50, -100, frame, image)).toBe(75);
});

it("stays within 0 and 100", () => {
  expect(draggedCoverPosition(10, 500, frame, image)).toBe(0);
  expect(draggedCoverPosition(90, -500, frame, image)).toBe(100);
});

it("does not move when the image has no overflow", () => {
  expect(
    draggedCoverPosition(40, 80, frame, { width: 1000, height: 200 }),
  ).toBe(40);
  expect(draggedCoverPosition(40, 80, frame, { width: 0, height: 0 })).toBe(40);
});
