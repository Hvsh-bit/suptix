import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SnackbarProvider } from "@/components/ui/Snackbar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const viewport: Viewport = {
  themeColor: "#090909",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  applicationName: "SUPTIX",
  title: {
    default: "SUPTIX — Plataforma Segura de Gestión de Tickets",
    template: "%s | SUPTIX",
  },
  description:
    "Plataforma moderna de gestión y seguimiento de tickets de soporte con tablero Kanban, notificaciones en tiempo real y trazabilidad completa.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "es_CL",
    url: "/",
    siteName: "SUPTIX",
    title: "SUPTIX — Plataforma Segura de Gestión de Tickets",
    description:
      "Gestiona incidencias con tablero Kanban, control de SLA, adjuntos privados y notificaciones en tiempo real.",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: "SUPTIX — Plataforma Segura de Gestión de Tickets",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "SUPTIX — Plataforma Segura de Gestión de Tickets",
    description:
      "Gestiona incidencias con tablero Kanban, control de SLA, adjuntos privados y notificaciones en tiempo real.",
    images: ["/twitter-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-[#090909] text-[#F2F2F2] selection:bg-[#FF5A00]/30 selection:text-[#F2F2F2]">
        <SnackbarProvider>{children}</SnackbarProvider>
      </body>
    </html>
  );
}
