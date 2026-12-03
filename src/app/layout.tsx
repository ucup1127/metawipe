import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const siteDescription =
  "Periksa dan hapus lokasi GPS, jenis kamera, serta waktu pengambilan foto langsung di perangkat Anda tanpa mengurangi kualitas gambar.";

export const metadata: Metadata = {
  metadataBase: new URL("https://klyra-wipe.vercel.app"),
  title: "Klyra — Hapus Data Lokasi GPS & Info Tersembunyi dari Foto",
  description: siteDescription,
  openGraph: {
    title: "Klyra — Hapus Data Lokasi GPS & Info Tersembunyi dari Foto",
    description: siteDescription,
    url: "https://klyra-wipe.vercel.app",
    siteName: "Klyra",
    type: "website",
    images: [
      {
        url: "/logo.svg",
        width: 64,
        height: 64,
        alt: "Klyra Logo",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Klyra — Hapus Data Lokasi GPS & Info Tersembunyi dari Foto",
    description: siteDescription,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${jetBrainsMono.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full bg-white text-[#0F172A] font-sans overflow-x-hidden selection:bg-[#1D63DC]/15 selection:text-[#1D63DC]">
        {children}
      </body>
    </html>
  );
}
