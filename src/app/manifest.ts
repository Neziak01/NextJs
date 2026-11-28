import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Second cerveau",
    short_name: "Cerveau",
    description: "Note ce que tu apprends. Révise au bon moment.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5f0",
    theme_color: "#4f46e5",
    lang: "fr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Android : « Partager » depuis YouTube, Chrome… → ouvre le formulaire pré-rempli.
    share_target: {
      action: "/",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
