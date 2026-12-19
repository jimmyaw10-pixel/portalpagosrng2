"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function withOperator(href: string, operatorId: string) {
  if (!operatorId) return href;
  const url = new URL(href, "https://ragnar.local");
  url.searchParams.set("id", operatorId);
  return `${url.pathname}?${url.searchParams.toString()}`;
}

export function BrandLink() {
  return (
    <Suspense
      fallback={
        <Link href="/" className="brand">
          <span className="mark">R</span>
          <span>
            <small>Portal de pagos</small>
            Ragnar
          </span>
        </Link>
      }
    >
      <Brand />
    </Suspense>
  );
}

function Brand() {
  const search = useSearchParams();
  const operatorId = search.get("id")?.trim() ?? "";
  return (
    <Link href={withOperator("/", operatorId)} className="brand">
      <span className="mark">R</span>
      <span>
        <small>Portal de pagos</small>
        Ragnar
      </span>
    </Link>
  );
}

function Links() {
  const pathname = usePathname();
  const search = useSearchParams();
  const operatorId = search.get("id")?.trim() ?? "";

  return (
    <nav className="nav-links">
      <Link className={pathname === "/" ? "active" : undefined} href={withOperator("/", operatorId)}>
        Cobrar
      </Link>
      <Link
        className={pathname === "/historial" || pathname === "/pagos" ? "active" : undefined}
        href={withOperator("/historial", operatorId)}
      >
        Historial
      </Link>
    </nav>
  );
}

export function NavLinks() {
  return (
    <Suspense
      fallback={
        <nav className="nav-links">
          <Link href="/">Cobrar</Link>
          <Link href="/historial">Historial</Link>
        </nav>
      }
    >
      <Links />
    </Suspense>
  );
}
