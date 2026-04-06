"use client";

import Link from "next/link";
import Image from "next/image";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useGenesisUI } from "@/state/useGenesisUI";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/state/useAuth";
import { LayoutGrid, MessageCircle, Utensils, Zap, ClipboardList, Activity, Target } from "lucide-react";

interface SidebarProps {
  isMobile?: boolean;
}

export function Sidebar({ isMobile = false }: SidebarProps) {
  const { isLoading, sessions, currentSessionId, selectSession, createSession, messagesBySession } = useGenesisUI();
  const { token } = useAuth();
  const pathname = usePathname();
  const hasAccess = Boolean(token);

  const recentSessions = useMemo(
    () => [...sessions].sort((a, b) => b.createdAt - a.createdAt).slice(0, 2),
    [sessions],
  );

  const specialties = [
    { href: "/", label: "Dashboard", icon: <LayoutGrid size={18} />, description: "Visão geral da sua jornada" },
    { href: "/coach", label: "Coach Geral", icon: <MessageCircle size={18} />, description: "Orientações completas de saúde" },
    { href: "/receitas", label: "Receitas", icon: <Utensils size={18} />, description: "Pratos saudáveis e saborosos" },
    { href: "/personal-trainer", label: "Personal Trainer", icon: <Zap size={18} />, description: "Treinos personalizados" },
    { href: "/dieta", label: "Plano Alimentar", icon: <ClipboardList size={18} />, description: "Seu plano alimentar semanal" },
    { href: "/calculadora", label: "Nutrição", icon: <Activity size={18} />, description: "Diário nutricional e análise de alimentos" },
    { href: "/objetivos", label: "Definir Objetivos", icon: <Target size={18} />, description: "Configure seu perfil e metas" },
  ];

  return (
    <aside
      className={clsx(
        "relative flex w-80 flex-col gap-6 p-6 text-white",
        "bg-[#1C1C1C]",
        isMobile
          ? "w-full max-w-[22rem] rounded-2xl border border-white/[0.06] max-h-[calc(100vh-1.5rem)] overflow-y-auto"
          : "sticky top-0 h-screen border-r border-white/[0.06]",
      )}
    >
      <section className="space-y-4">
        <Image
          src="/logo.png"
          alt="Coach AI"
          width={160}
          height={48}
          className="h-10 w-auto object-contain"
          priority
        />

        <div className="space-y-1">
          {specialties.map((specialty) => {
            const isActive = pathname === specialty.href;
            return (
              <Link
                key={specialty.href}
                href={specialty.href}
                onClick={() => {
                  if (pathname !== specialty.href && hasAccess) {
                    setTimeout(() => createSession().catch(console.error), 100);
                  }
                }}
                className={clsx(
                  "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-150",
                  isActive
                    ? "border-l-[3px] border-[#E8000D] bg-[#E8000D]/10 pl-2.5 text-white"
                    : "border-l-[3px] border-transparent text-[#A0A0A0] hover:bg-white/5 hover:text-white pl-2.5"
                )}
              >
                <span className="flex items-center justify-center text-[#A0A0A0] group-hover:text-white transition-colors" aria-hidden="true">{specialty.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold" style={{ fontFamily: "var(--font-heading)" }}>
                    {specialty.label}
                  </div>
                  <div className="text-[10px] text-[#A0A0A0]/60 truncate">
                    {specialty.description}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="h-px w-full bg-white/[0.06]" />

      <section className="space-y-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.35em] text-[#A0A0A0]">Conversas Recentes</p>
        </div>
        <Button
          onClick={() => createSession().catch(console.error)}
          disabled={isLoading || !hasAccess}
          className="w-full justify-center border border-white/10 bg-transparent text-sm font-semibold text-white hover:border-[#E8000D] hover:bg-[#E8000D]/10 disabled:opacity-40"
        >
          + Nova Conversa
        </Button>
      </section>

      <section className="flex-1 overflow-hidden">
        <div className="-mr-3 flex h-full flex-col gap-1.5 overflow-y-auto pr-3">
          {isLoading ? (
            <div className="rounded-lg bg-white/5 p-4 text-xs text-[#A0A0A0]">
              Carregando threads…
            </div>
          ) : recentSessions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/10 p-6 text-center text-xs text-[#A0A0A0]">
              Nenhuma thread ativa ainda.
            </div>
          ) : (
            recentSessions.map((session) => {
              const active = session.id === currentSessionId;
              const sessionMessages = messagesBySession[session.id] ?? [];
              const lastMessage = sessionMessages.slice(-1)[0]?.content ?? "";
              const createdLabel = new Date(session.createdAt).toLocaleDateString("pt-BR");
              return (
                <button
                  key={session.id}
                  onClick={() => selectSession(session.id).catch(console.error)}
                  className={clsx(
                    "flex flex-col gap-1 rounded-lg px-3 py-2.5 text-left transition-all",
                    active
                      ? "bg-[#E8000D]/10 text-white border border-[#E8000D]/30"
                      : "text-[#A0A0A0] hover:bg-white/5 hover:text-white border border-transparent",
                  )}
                >
                  <span className="text-sm font-semibold text-white truncate" style={{ fontFamily: "var(--font-heading)" }}>
                    {session.title}
                  </span>
                  <p className="line-clamp-1 text-xs text-[#A0A0A0]">
                    {lastMessage || "Sem mensagens ainda."}
                  </p>
                  <div className="text-[10px] text-[#A0A0A0]/50">
                    {sessionMessages.length} msgs · {createdLabel}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] p-4">
        <p className="text-xs text-[#A0A0A0]">Histórico completo de conversas</p>
        <Link
          href="/history"
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#E8000D] transition hover:opacity-80"
        >
          Abrir histórico →
        </Link>
      </div>
    </aside>
  );
}
