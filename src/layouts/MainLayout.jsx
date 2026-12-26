import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { CatalogProvider } from "../context/CatalogContext";
import { useCatalog } from "../hooks/useCatalog";
import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";

export default function MainLayout() {
  return (
    <CatalogProvider>
      <MainLayoutContent />
    </CatalogProvider>
  );
}

function MainLayoutContent() {
  const { pathname } = useLocation();
  const catalog = useCatalog();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const catalogPage = pathname === "/" || pathname === "/tours" ||
    pathname === "/destinations" || pathname === "/about" ||
    pathname.startsWith("/details/") || pathname.startsWith("/destinations/");

  return (
    <>
      <Navbar />
      {catalogPage && catalog.loading && (
        <div className="catalog-notice" role="status">
          Loading live tour information…
        </div>
      )}
      {catalogPage && catalog.error && (
        <div className="catalog-notice catalog-notice-error" role="alert">
          <span>
            Live tour information is unavailable.{" "}
            {catalog.isDemo ? "Showing the built-in preview while the connection is unavailable." : catalog.error}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={catalog.retry}>Retry</button>
        </div>
      )}
      <main id="main"><Outlet /></main>
      <Footer />
    </>
  );
}
