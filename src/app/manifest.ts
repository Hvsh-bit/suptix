import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SUPTIX — Plataforma Segura de Gestión de Tickets",
    short_name: "SUPTIX",
    description:
      "Plataforma moderna de gestión y seguimiento de tickets de soporte con tablero Kanban, notificaciones en tiempo real y trazabilidad completa.",
    start_url: "/",
    display: "standalone",
    background_color: "#090909",
    theme_color: "#FF5A00",
    lang: "es",
    icons: [
      {
        src: "/icons/suptix-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/suptix-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/suptix-logo.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
