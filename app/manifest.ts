import type { MetadataRoute } from "next";

/** Lets a phone or computer install the site like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Calendar and tasks",
    short_name: "Calendar",
    description: "Plan daily and weekly tasks, and give each one a time.",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f2f7",
    theme_color: "#f2f2f7",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
