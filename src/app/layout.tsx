import type { Metadata } from "next";
import { Manrope, Syne } from "next/font/google";
import { BrandLink, NavLinks } from "@/components/NavLinks";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
});

export const metadata: Metadata = {
  title: "Portal de pagos Ragnar",
  description: "Portal de cobros con tarjeta de Ragnar, procesado por Wompi Bancolombia.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${manrope.variable} ${syne.variable}`}>
        <div className="shell">
          <header className="nav">
            <BrandLink />
            <NavLinks />
          </header>
          {children}
          <footer className="footer">
            Portal de pagos Ragnar · cobro con tarjeta a través de Wompi.
          </footer>
        </div>
      </body>
    </html>
  );
}
