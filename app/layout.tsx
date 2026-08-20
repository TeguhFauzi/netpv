import type { Metadata } from "next";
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
    default: "NetProvider — Internet Cepat & Stabil untuk Keluarga",
    template: "%s | NetProvider",
  },
  description:
    "Nikmati layanan internet unlimited tanpa FUP dengan kecepatan hingga 100 Mbps. Streaming, gaming, dan WFH tanpa hambatan bersama NetProvider.",
  keywords: ["internet", "ISP", "wifi", "provider", "internet rumah", "unlimited"],
  authors: [{ name: "NetProvider" }],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const dictionary = await getDictionary();
  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable}`}
      style={{ height: '100%' }}
    >
      <body style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
        <Providers>
          <TranslationProvider dictionary={dictionary}>
            {children}
          </TranslationProvider>
        </Providers>
      </body>
    </html>
  );
}
