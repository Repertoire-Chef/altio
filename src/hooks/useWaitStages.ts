import { useCallback, useEffect, useState } from 'react';

/**
 * Counts how far a wait has got: stage 0 at start, then 1, 2… as each mark (ms) passes.
 * Used for "Signing you in" → "Getting your account ready" → slow notes (DESIGN.md §7.5).
 * `marks` must be a stable (module-level) array.
 */
export function useWaitStages(marks: readonly number[]) {
  // run > 0 = waiting (a new number per start); run <= 0 = stopped.
  const [run, setRun] = useState(0);
  const [hit, setHit] = useState({ run: 0, stage: 0 });

  useEffect(() => {
    if (run <= 0) return;
    const ts = marks.map((ms, i) => setTimeout(() => setHit({ run, stage: i + 1 }), ms));
    return () => ts.forEach(clearTimeout);
  }, [run, marks]);

  const start = useCallback(() => setRun((r) => Math.abs(r) + 1), []);
  const stop = useCallback(() => setRun((r) => -Math.abs(r)), []);
  return { stage: run > 0 && hit.run === run ? hit.stage : 0, start, stop };
}
