/** Time one step of the simulation may take, in milliseconds: beyond it, a frame no longer fits in a sixtieth of a second. */
const BUDGET = 7;
const SAMPLE = 24;
const FEWEST = 3;

/**
 * Watches how long the steps take and gives the number of substeps the device can afford. It only goes down: a slow
 * phone gets a slightly more elastic cloth instead of a jerky one.
 */
export function pacer(substeps: number): (cost: number) => number {
  let costs: number[] = [];
  return (cost) => {
    costs.push(cost);
    if (costs.length < SAMPLE) return substeps;
    // The median ignores the pauses caused by the rest of the page.
    const median = costs.sort((a, b) => a - b)[SAMPLE / 2];
    costs = [];
    if (median > BUDGET) substeps = Math.max(FEWEST, Math.min(substeps - 1, Math.floor((substeps * BUDGET) / median)));
    return substeps;
  };
}
