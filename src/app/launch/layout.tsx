import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "EVL — Launching February 27, 2027",
  description:
    "Eternia Volleyball League is returning soon. Registrations opening shortly — mark your calendar for February 27, 2027.",
};

export default function LaunchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
