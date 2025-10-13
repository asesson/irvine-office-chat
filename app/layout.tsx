import type { Metadata } from "next";
import { Bodoni_Moda } from 'next/font/google';
import "./globals.css";

const bodoniModa = Bodoni_Moda({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bodoni-moda',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "Irvine Office Chat",
  description: "AI-powered office space search assistant for Irvine Company properties",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={bodoniModa.variable}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
