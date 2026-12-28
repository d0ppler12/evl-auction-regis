/** Shown before registering, while every place is taken. */
export function WaitlistNotice({ seasonLabel }: { seasonLabel: string }) {
  return (
    <p className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-sm text-sky-900">
      <strong>{seasonLabel} is full right now.</strong> You can still register and join the waitlist.
      Places go to players in the order they registered.
    </p>
  );
}

/** Shown after registering, when the player has to wait. */
export function WaitlistResult({
  position,
  seasonLabel,
}: {
  position: number | null;
  seasonLabel: string;
}) {
  return (
    <>
      All {seasonLabel} places are taken. You are{" "}
      <strong className="text-slate-900">number {position}</strong> on the waitlist, and you move up
      automatically when a place frees up. Please don&apos;t pay the entry fee until you have a place.
    </>
  );
}
