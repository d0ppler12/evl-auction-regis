"use client";

import { useEffect } from "react";
import { useAppInstall } from "@/lib/app-install";
import { InstallSheet } from "./InstallSheet";

/** Lets every page work as an installed phone app. */
export default function AppShell() {
  const { sheetOpen } = useAppInstall();

  useEffect(() => {
    // In development the worker would hide the dev server's own errors.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch((err) => {
      console.error("Service worker registration failed", err);
    });
  }, []);

  return sheetOpen ? <InstallSheet /> : null;
}
