import { Outlet, ScrollRestoration } from "react-router-dom";
import { SiteHeader } from "@/components/navigation/SiteHeader";
import { SiteFooter } from "@/components/navigation/SiteFooter";

export function PublicLayout({ bare = false }: { bare?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main id="main"><Outlet /></main>
      {!bare && <SiteFooter />}
      <ScrollRestoration />
    </>
  );
}
