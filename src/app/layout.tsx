import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Vinyl Night",
  description: "Drop the needle. The tracklist writes itself.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <head>
        <script
          defer
          src="https://analytics.gioguarin.com/script.js"
          data-website-id="ac727e39-6823-4cff-865f-38ec91ec60bf"
          data-domains="vinyl.gioguarin.com"
        />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
