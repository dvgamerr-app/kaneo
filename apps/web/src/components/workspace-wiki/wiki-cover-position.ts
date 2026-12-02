const clamp = (value: number) => Math.min(100, Math.max(0, value));

// object-position Y (percent) after dragging the cover `deltaY` pixels.
// The image is scaled to cover the frame, so only the overflow can move.
export function draggedCoverPosition(
  start: number,
  deltaY: number,
  frame: { width: number; height: number },
  image: { width: number; height: number },
) {
  if (!image.width || !image.height) return clamp(start);
  const overflow = (frame.width * image.height) / image.width - frame.height;
  if (overflow <= 0) return clamp(start);
  return Math.round(clamp(start - (deltaY / overflow) * 100));
}
