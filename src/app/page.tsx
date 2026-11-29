"use client";

import { useCallback, useEffect, useState } from "react";
import { Navbar } from "@/components/ob/Navbar";
import { Footer } from "@/components/ob/Footer";
import { Landing } from "@/components/ob/Landing";
import { Dashboard } from "@/components/ob/Dashboard";
import { PricingSection } from "@/components/ob/Pricing";
import { LearnSection } from "@/components/ob/Learn";

export type View = "home" | "dashboard" | "pricing" | "learn";

function parseHash(): { view: View; params: URLSearchParams } {
  const h = window.location.hash.replace(/^#\/?/, "");
  const [path, query] = h.split("?");
  const params = new URLSearchParams(query ?? "");
  switch (path) {
    case "dashboard":
      return { view: "dashboard", params };
    case "pricing":
      return { view: "pricing", params };
    case "learn":
      return { view: "learn", params };
    default:
      return { view: "home", params };
  }
}

export default function Home() {
  const [route, setRoute] = useState<{ view: View; params: URLSearchParams }>({ view: "home", params: new URLSearchParams() });

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0 });
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = useCallback((v: View, params?: Record<string, string>) => {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    window.location.hash = v === "home" ? "/" : `/${v}${qs}`;
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar view={route.view} navigate={navigate} />
      <main className="flex-1">
        {route.view === "home" && <Landing navigate={navigate} />}
        {route.view === "dashboard" && <Dashboard initialSymbol={route.params.get("symbol")} />}
        {route.view === "pricing" && <PricingSection navigate={navigate} />}
        {route.view === "learn" && <LearnSection />}
      </main>
      <Footer />
    </div>
  );
}
