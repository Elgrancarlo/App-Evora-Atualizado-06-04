"use client";

import { ReactNode, useState } from "react";
import clsx from "clsx";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/app/Sidebar";
import { TopBar } from "@/components/app/TopBar";
import { AttributionBeacon } from "@/components/AttributionBeacon";
import { useAuth } from "@/state/useAuth";
import BottomNav from "@/components/app/BottomNav";
import { OfflineIndicator } from "@/components/app/OfflineIndicator";
import { InstallPrompt } from "@/components/app/InstallPrompt";

interface AppChromeProps {
  children: ReactNode;
}

export function AppChrome({ children }: AppChromeProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pathname = usePathname();
  const { token } = useAuth();

  const closeSidebar = () => setIsSidebarOpen(false);
  const isTermsPage = pathname?.startsWith("/termos");
  const isHomePage = pathname === "/";

  if (isTermsPage) {
    return (
      <div className="relative min-h-screen bg-[#141414] text-[#A0A0A0]">
        <main className="relative mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">{children}</main>
      </div>
    );
  }

  if (isHomePage && !token) {
    return (
      <div className="relative h-screen overflow-hidden bg-[#141414]" style={{ height: '100svh' }}>
        <AttributionBeacon />
        <main className="h-full overflow-y-auto">{children}</main>
      </div>
    );
  }

  return (
    <div className="relative h-screen overflow-hidden bg-[#141414]" style={{ height: '100svh' }}>
      <AttributionBeacon />
      <div className="relative flex h-full flex-col lg:flex-row">
        <OfflineIndicator />
        <div className="hidden lg:block">
          <Sidebar />
        </div>

        <div className="flex min-h-0 flex-1 flex-col lg:h-full">
          <TopBar onToggleSidebar={() => setIsSidebarOpen(true)} />
          <main className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col pb-16 lg:pb-0">{children}</main>
        </div>

        {/* Mobile sidebar */}
        <div
          className={clsx(
            "fixed inset-y-0 left-0 z-50 w-[min(85vw,20rem)] max-w-full transform transition-transform duration-300 lg:hidden",
            isSidebarOpen ? "translate-x-0" : "-translate-x-full",
          )}
          aria-hidden={!isSidebarOpen}
        >
          <Sidebar isMobile />
          <button
            type="button"
            onClick={closeSidebar}
            className="absolute right-3 top-3 rounded-full border border-white/20 bg-[#1C1C1C] px-3 py-1 text-[11px] uppercase tracking-[0.35em] text-white hover:border-[#E8000D]"
          >
            Fechar
          </button>
        </div>

        {isSidebarOpen ? (
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={closeSidebar}
            aria-label="Fechar navegação"
          />
        ) : null}
        <BottomNav />
        <InstallPrompt />
      </div>
    </div>
  );
}
