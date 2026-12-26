import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Calendar and tasks",
  description: "Plan daily and weekly tasks, and give each one a time.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
