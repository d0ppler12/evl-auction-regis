"use client";

import { useEffect, useState } from "react";
import { fetchCached, getCachedData, SESSION_URL } from "./client-cache";

type SessionResponse = { signedIn: boolean };

/** Whether a player is signed in. Components on the same page share one session request. */
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState(
    () => getCachedData<SessionResponse>(SESSION_URL)?.signedIn ?? false
  );

  useEffect(() => {
    let active = true;
    fetchCached<SessionResponse>(SESSION_URL, {
      staleTimeMs: 60_000,
      persist: false,
    })
      .then((data) => {
        if (active) setSignedIn(Boolean(data?.signedIn));
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, []);

  return [signedIn, setSignedIn] as const;
}
