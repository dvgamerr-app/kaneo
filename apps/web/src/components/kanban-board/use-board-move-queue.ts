import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type BoardMove = {
  activeId: string;
  overId: string;
  insertAfterTarget?: boolean;
};

export function useBoardMoveQueue({
  projectId,
  board,
  waiting,
  disabled,
  onMove,
  onCancel,
}: {
  projectId: string;
  /** The board being rendered; a started move stays in `pendingMoves` until it changes. */
  board?: object;
  waiting: boolean;
  disabled: boolean;
  onMove: (move: BoardMove, onSettled: (failed?: boolean) => void) => void;
  onCancel: () => void;
}) {
  const [queue, setQueue] = useState<Array<BoardMove & { projectId: string }>>(
    [],
  );
  // Query observers render a cache write on a later tick, so the board prop
  // lacks a started move for a frame. Keep showing it until the board changes,
  // or the dropped card snaps back to its old column.
  const [landing, setLanding] = useState<{
    move: BoardMove;
    board?: object;
  } | null>(null);
  const boardRef = useRef(board);
  useEffect(() => {
    boardRef.current = board;
  });
  const processing = useRef(false);

  const processMove = useCallback(
    (move: BoardMove) => {
      // Mutation pending state can lag the next queued drop.
      processing.current = true;
      setLanding({ move, board: boardRef.current });
      onMove(move, (failed) => {
        processing.current = false;
        setLanding(null);
        // Queued drops were aimed at the board this failed move would have made.
        setQueue((queue) => (failed ? [] : [...queue]));
      });
    },
    [onMove],
  );

  useEffect(() => {
    if (!queue.length) return;
    if (disabled || queue[0].projectId !== projectId) {
      setQueue([]);
      onCancel();
      return;
    }
    if (waiting || processing.current) return;
    const [move, ...remaining] = queue;
    setQueue(remaining);
    processMove(move);
  }, [queue, projectId, waiting, disabled, processMove, onCancel]);

  const queueMove = (move: BoardMove) => {
    if (!disabled) {
      if (!waiting && !processing.current && !queue.length) {
        processMove(move);
      } else {
        setQueue((queue) => [...queue, { ...move, projectId }]);
      }
    }
  };

  const pendingMoves = useMemo<BoardMove[]>(
    () =>
      landing && landing.board === board ? [landing.move, ...queue] : queue,
    [landing, board, queue],
  );

  return { queueMove, pendingMoves };
}
