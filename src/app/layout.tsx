import type { Metadata } from "next";
import { Manrope, Syne } from "next/font/google";
import Link from "next/link";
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
  title: "Caja — Pagos con tarjeta Wompi",
  description: "Plataforma de cobros con tarjeta de crédito y débito usando Wompi Bancolombia.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${manrope.variable} ${syne.variable}`}>
        <div className="shell">
          <header className="nav">
            <Link href="/" className="brand">
              <span className="mark">C</span>
              Caja
            </Link>
            <nav className="nav-links">
              <Link href="/">Cobrar</Link>
              <Link href="/pagos">Pagos</Link>
            </nav>
          </header>
          {children}
          <footer className="footer">
            Pagador y tarjeta se diligencian aquí. El cobro sale a Wompi al dar Pagar, sin otra pantalla.
          </footer>
        </div>
      </body>
    </html>
  );
}
