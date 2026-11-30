/**
 * A wait that never ends is a hang the reader cannot tell from a slow lane.
 *
 * `docs/design.md` § Wait states: a hidden wait is indistinguishable from a
 * hang, and a wait the system cannot explain must still end honestly. The
 * generation chain — Firebase AI Logic, the dormant on-device path, or the
 * Convex cloud action — is a single promise with no clock on it. When that
 * promise never settles (a stalled network, an SDK negotiation that never
 * resolves), the arrival ceremony has no exit: the reader is left in a room
 * that goes quiet and never speaks again.
 *
 * `withTimeout` is that clock. It does not cancel the underlying work — a
 * letter that lands after the deadline is still mail, and the mutations that
 * file it are idempotent — it only stops the reader from waiting on it. The
 * loser is kept under a handler so a late rejection never surfaces as an
 * unhandled promise rejection.
 */

/**
 * Ninety seconds is generous for every honest lane — cloud generation is
 * seconds, on-device first runs tens of seconds — and finite enough that the
 * wait ends while the reader still remembers asking. The failure copy states
 * the number because the design rule is to mean what the wait copy says.
 */
export const GENERATION_TIMEOUT_MS = 90_000;

export function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  makeError: () => Error,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(makeError());
    }, ms);
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}
