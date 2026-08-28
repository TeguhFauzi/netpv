import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Providers from "./Providers";
import { getLocale, getDictionary } from "../lib/i18n";
import { TranslationProvider } from "./providers/TranslationProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "DualSync",
    template: "%s | DualSync",
  },
  description: "Posisi peta dan live chat bersama pasangan.",
  keywords: ["pasangan", "chat", "lokasi", "peta"],
  authors: [{ name: "DualSync" }],
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "DualSync",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const dictionary = await getDictionary();
  return (
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body>
        <Providers>
          <TranslationProvider dictionary={dictionary}>
            {children}
          </TranslationProvider>
        </Providers>
      </body>
    </html>
  );
}
