import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Inter, Noto_Sans_Symbols_2 } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-grotesk",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-inter",
});

// Astrological / symbol fallback for codepoints (e.g. Pluto U+2BD3) that
// the primary text fonts don't include. Loaded for the "symbols2" subset
// only — small payload, added as a CSS-variable fallback in globals.css.
const notoSymbols = Noto_Sans_Symbols_2({
  subsets: ["symbols"],
  weight: ["400"],
  variable: "--font-symbols",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Starchart",
  description: "Astrology report writing environment",
  icons: {
    icon: { url: "/icon.svg", type: "image/svg+xml" },
    shortcut: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable} ${notoSymbols.variable}`}>
      <body className="antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
