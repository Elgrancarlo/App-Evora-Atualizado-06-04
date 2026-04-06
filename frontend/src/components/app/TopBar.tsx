"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { useGenesisUI } from "@/state/useGenesisUI";
import { useAuth } from "@/state/useAuth";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

interface TopBarProps {
  onToggleSidebar?: () => void;
}

export function TopBar({ onToggleSidebar }: TopBarProps) {
  const pathname = usePathname();
  const {
    models,
    selectedModelId,
    setSelectedModelId,
    useTavily,
    setUseTavily,
  } = useGenesisUI();
  const { logout, token } = useAuth();
  const [isMounted, setIsMounted] = useState(false);
  const [isModelPanelOpen, setIsModelPanelOpen] = useState(false);
  const hasAccess = Boolean(token);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-30 flex flex-row items-center justify-between border-b border-white/[0.06] bg-[#1C1C1C] px-4 py-2 text-white sm:px-6 md:px-8">
        <div className="flex items-center gap-3 md:items-center">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white transition hover:border-[#E8000D] hover:bg-[#E8000D]/10 lg:hidden"
            aria-label="Abrir menu"
          >
            <span className="flex flex-col gap-1.5">
              <span className="block h-0.5 w-5 bg-white" />
              <span className="block h-0.5 w-5 bg-white" />
              <span className="block h-0.5 w-5 bg-white" />
            </span>
          </button>
          <div className="flex items-center gap-2">
            <Image
              src="/logo-mark.png"
              alt="Coach AI"
              width={32}
              height={32}
              className="h-8 w-auto object-contain lg:hidden"
              priority
            />
            <Image
              src="/logo.png"
              alt="Coach AI"
              width={120}
              height={36}
              className="hidden h-8 w-auto object-contain lg:block"
              priority
            />
          </div>
          <nav className="hidden items-center gap-1 text-[12px] uppercase tracking-[0.25em] md:flex">
            <Link
              href="/"
              className={clsx(
                "rounded-lg px-3 py-2 transition sm:px-4",
                pathname === "/"
                  ? "bg-[#E8000D]/10 text-white"
                  : "text-[#A0A0A0] hover:bg-white/5 hover:text-white",
              )}
            >
              Console
            </Link>
            <Link
              href="/history"
              className={clsx(
                "rounded-lg px-3 py-2 transition sm:px-4",
                pathname === "/history"
                  ? "bg-[#E8000D]/10 text-white"
                  : "text-[#A0A0A0] hover:bg-white/5 hover:text-white",
              )}
            >
              Histórico
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          {hasAccess ? (
            <>
              <Switch
                checked={useTavily}
                label={useTavily ? "Busca Web ativa" : "Busca Web inativa"}
                onClick={() => setUseTavily(!useTavily)}
                className="text-[12px]"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={logout}
                className="border border-white/10 text-[10px] uppercase tracking-[0.4em] hover:border-[#E8000D] hover:bg-[#E8000D]/10"
              >
                Sair
              </Button>
            </>
          ) : (
            <div className="flex justify-start text-[11px] uppercase tracking-[0.35em] text-[#A0A0A0] sm:justify-end">
              Aguardando autenticação
            </div>
          )}
        </div>
      </header>
      {isMounted && isModelPanelOpen
        ? createPortal(
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-6 py-10">
              <div className="relative w-full max-w-4xl rounded-2xl border border-white/10 bg-[#1E1E1E] p-8 text-white">
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.4em] text-[#E8000D]">Seleção de Modelo</p>
                    <h2 className="text-3xl font-bold uppercase" style={{ fontFamily: "var(--font-heading)" }}>
                      Ajuste tático
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsModelPanelOpen(false)}
                    className="rounded-full border border-white/20 px-4 py-2 text-sm uppercase tracking-[0.35em] text-white hover:border-[#E8000D]"
                  >
                    Fechar
                  </button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {models.map((model) => {
                    const active = model.id === selectedModelId;
                    return (
                      <button
                        key={model.id}
                        onClick={() => {
                          setSelectedModelId(model.id);
                          setIsModelPanelOpen(false);
                        }}
                        className={clsx(
                          "flex flex-col gap-2 rounded-lg border px-4 py-5 text-left transition-all",
                          active
                            ? "border-[#E8000D] bg-[#E8000D]/10 text-white"
                            : "border-white/10 bg-white/5 text-[#A0A0A0] hover:border-[#E8000D]/40 hover:bg-white/10 hover:text-white",
                        )}
                      >
                        <span className="text-lg font-semibold uppercase" style={{ fontFamily: "var(--font-heading)" }}>
                          {model.label}
                        </span>
                        <span className="text-xs text-[#A0A0A0]">{model.id}</span>
                        <div className="text-[11px] uppercase tracking-[0.35em] text-[#A0A0A0]">
                          Custo in/out ${model.inputCost.toFixed(2)} / ${model.outputCost.toFixed(2)}
                        </div>
                        {active ? (
                          <span className="rounded-full border border-[#E8000D] px-3 py-1 text-center text-[10px] uppercase tracking-[0.4em] text-[#E8000D]">
                            Em uso
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
