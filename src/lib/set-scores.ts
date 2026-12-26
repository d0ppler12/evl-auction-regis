/** Points each team scored in one finished set. */
export type SetScore = { a: number; b: number };

/** Cleans set scores sent by the admin pages. Throws if a set has no winner. */
export function parseSetScores(value: unknown): SetScore[] {
  if (!Array.isArray(value)) throw new Error("Set scores must be a list");
  return value.map((set, index) => {
    const a = Number(set?.a);
    const b = Number(set?.b);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
      throw new Error(`Set ${index + 1} needs a whole number for both teams`);
    }
    if (a === b) throw new Error(`Set ${index + 1} is level, so it has no winner`);
    return { a, b };
  });
}

export function countSetsWon(sets: SetScore[]) {
  const wonByA = sets.filter((set) => set.a > set.b).length;
  return { sets_team_a: wonByA, sets_team_b: sets.length - wonByA };
}

export function swapSetScores(sets: SetScore[]): SetScore[] {
  return sets.map(({ a, b }) => ({ a: b, b: a }));
}

/** "25-21, 19-25, 15-12", or an empty string when no set scores were saved. */
export function formatSetScores(sets: SetScore[] | null | undefined) {
  return (sets ?? []).map((set) => `${set.a}-${set.b}`).join(", ");
}
