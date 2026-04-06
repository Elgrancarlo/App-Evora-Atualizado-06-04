"use client";

import { FormEvent, useState } from "react";
import { useAuth } from "@/state/useAuth";
import { Alert } from "@/components/ui/alert";
import { useDashboard } from "@/hooks/useDashboard";
import Link from "next/link";
import { Camera, Utensils, Zap, Target, Flame, TrendingUp, User, Lightbulb, MessageSquare } from "lucide-react";

// Sparkline SVG — decorativo, sem biblioteca
function Sparkline({ trend }: { trend: "up" | "flat" | "down" }) {
  const paths = {
    up:   "M0,38 C20,34 40,26 70,18 S110,10 140,6 S155,4 160,3",
    flat: "M0,24 C30,20 60,28 90,22 S120,20 160,24",
    down: "M0,6 C20,10 50,18 80,24 S110,30 130,34 S150,37 160,40",
  };
  const colors = { up: "#22C55E", flat: "#E8000D", down: "#F59E0B" };
  const c = colors[trend];
  return (
    <svg width="100%" height="44" viewBox="0 0 160 44" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`sg-${trend}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c} stopOpacity="0.25" />
          <stop offset="100%" stopColor={c} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={paths[trend] + " L160,44 L0,44 Z"} fill={`url(#sg-${trend})`} />
      <path d={paths[trend]} fill="none" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Status badge pill
function StatusBadge({ status }: { status?: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    on_track: { label: "No ritmo",   cls: "bg-[#E8000D]/10 text-[#E8000D]" },
    ahead:    { label: "Acelerado",  cls: "bg-green-500/10 text-green-400" },
    behind:   { label: "Ajustar",    cls: "bg-amber-500/10 text-amber-400" },
  };
  const cfg = map[status ?? "on_track"] ?? map.on_track;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function Dashboard() {
  const { token, isReady: authReady, isLoggingIn, loginError, login } = useAuth();
  const { data: dashboardData, isLoading: isDashboardLoading, error: dashboardError, refetch } = useDashboard();

  const [passkeyInput, setPasskeyInput] = useState("");
  const [localLoginError, setLocalLoginError] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLocalLoginError(null);
    if (!passkeyInput.trim()) {
      setLocalLoginError("Por favor, informe sua chave de acesso");
      return;
    }
    try {
      await login(passkeyInput);
    } catch {
      setLocalLoginError("Erro ao fazer login. Verifique sua chave de acesso.");
    }
  };

  if (!authReady || !token) {
    return (
      <main className="flex h-full flex-1 flex-col items-center justify-center gap-8 p-8 bg-[#141414]">
        <div className="flex max-w-md flex-col items-center gap-6 text-center">
          <div className="space-y-2">
            <h1 className="text-3xl font-black uppercase text-white" style={{ fontFamily: "var(--font-heading)" }}>
              Coach AI
            </h1>
            <p className="text-[#999999]">Acesse sua jornada personalizada de saúde e bem-estar</p>
          </div>
          <form onSubmit={handleLogin} className="w-full space-y-4">
            <input
              type="password"
              value={passkeyInput}
              onChange={(e) => setPasskeyInput(e.target.value)}
              placeholder="Informe sua chave de acesso"
              disabled={isLoggingIn}
              className="w-full rounded-xl border border-[#2A2A2A] bg-[#1C1C1C] px-4 py-3 text-white placeholder-[#999999] focus:border-[#E8000D] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full rounded-xl bg-[#E8000D] py-3 text-white font-semibold hover:bg-[#c40009] active:scale-[0.97] transition-all disabled:opacity-50"
            >
              {isLoggingIn ? "Entrando..." : "Entrar"}
            </button>
          </form>
          {(loginError || localLoginError) && (
            <Alert className="border-red-500/20 bg-red-500/10 text-red-400">
              {loginError || localLoginError}
            </Alert>
          )}
        </div>
      </main>
    );
  }

  if (dashboardError) {
    return (
      <main className="flex h-full flex-1 flex-col items-center justify-center gap-6 p-8 bg-[#141414]">
        <div className="text-center">
          <h1 className="text-3xl font-black uppercase text-white mb-2" style={{ fontFamily: "var(--font-heading)" }}>
            Dashboard
          </h1>
          <p className="text-[#999999] mb-6">Erro ao carregar dashboard</p>
          <Alert className="border-red-500/20 bg-red-500/10 text-red-400 mb-6">{dashboardError}</Alert>
        </div>
        <button
          onClick={refetch}
          className="rounded-xl bg-[#E8000D] px-6 py-3 text-white font-semibold hover:bg-[#c40009] active:scale-[0.97] transition-all"
        >
          Tentar Novamente
        </button>
      </main>
    );
  }

  if (isDashboardLoading) {
    return (
      <main className="flex h-full flex-1 flex-col bg-[#141414]">
        <div className="border-b border-[#2A2A2A] px-6 py-5">
          <div className="h-7 w-36 bg-white/5 rounded-lg animate-pulse mb-1.5" />
          <div className="h-4 w-48 bg-white/5 rounded animate-pulse" />
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl p-6 animate-pulse">
                <div className="flex items-start justify-between mb-4">
                  <div className="h-3 w-24 bg-white/10 rounded" />
                  <div className="h-10 w-10 bg-white/10 rounded-xl" />
                </div>
                <div className="h-9 w-32 bg-white/10 rounded mb-2" />
                <div className="h-3 w-20 bg-white/10 rounded mb-6" />
                <div className="h-[44px] bg-white/5 rounded" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <div key={i} className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl p-6 animate-pulse">
                <div className="h-3 w-24 bg-white/10 rounded mb-4" />
                <div className="space-y-2">
                  <div className="h-3 w-full bg-white/10 rounded" />
                  <div className="h-3 w-4/5 bg-white/10 rounded" />
                  <div className="h-3 w-3/5 bg-white/10 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  const trend =
    dashboardData?.progress_status === "ahead" ? "up" :
    dashboardData?.progress_status === "behind" ? "down" : "flat";

  return (
    <main className="flex h-full flex-1 flex-col bg-[#141414]">
      {/* Header */}
      <div className="border-b border-[#2A2A2A] px-6 py-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black uppercase text-white" style={{ fontFamily: "var(--font-heading)" }}>
              Dashboard
            </h1>
            <p className="text-sm text-[#999999] mt-0.5">
              Olá, {dashboardData?.user_name || "Usuário"} — sua jornada hoje
            </p>
          </div>
          <button
            onClick={refetch}
            disabled={isDashboardLoading}
            className="rounded-xl border border-[#2A2A2A] bg-[#1E1E1E] px-4 py-2 text-sm text-[#999999] hover:text-white hover:border-[#E8000D] active:scale-[0.97] transition-all"
          >
            Atualizar
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

          {/* Card: Calorias */}
          <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl overflow-hidden">
            <div className="p-5 pb-3">
              <div className="flex items-start justify-between mb-4">
                <p className="text-xs text-[#666] uppercase tracking-wide font-medium">Calorias Hoje</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8000D]/10">
                  <Flame size={18} className="text-[#E8000D]" strokeWidth={1.5} />
                </div>
              </div>
              <p className="text-3xl font-bold text-white leading-none tabular-nums">
                {dashboardData?.calories_consumed ?? 0}
                <span className="text-base text-[#666] font-normal ml-1">kcal</span>
              </p>
              <p className="text-xs text-[#666] mt-1.5">
                Meta: {dashboardData?.caloric_goal ?? 0} kcal
              </p>
              {dashboardData?.progress_percentage !== undefined && (
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-[#666] mb-1.5">
                    <span>Progresso</span>
                    <span className="text-white font-medium">{dashboardData.progress_percentage.toFixed(0)}%</span>
                  </div>
                  <div className="w-full bg-[#2A2A2A] rounded-full h-1.5">
                    <div
                      className="bg-[#E8000D] h-1.5 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(dashboardData.progress_percentage, 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="-mb-0.5">
              <Sparkline trend={trend} />
            </div>
          </div>

          {/* Card: Restantes */}
          <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl overflow-hidden">
            <div className="p-5 pb-3">
              <div className="flex items-start justify-between mb-4">
                <p className="text-xs text-[#666] uppercase tracking-wide font-medium">Restantes</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8000D]/10">
                  <TrendingUp size={18} className="text-[#E8000D]" strokeWidth={1.5} />
                </div>
              </div>
              <p className={`text-3xl font-bold leading-none tabular-nums ${
                (dashboardData?.calories_remaining ?? 0) >= 0 ? "text-white" : "text-[#E8000D]"
              }`}>
                {dashboardData?.calories_remaining ?? 0}
                <span className="text-base text-[#666] font-normal ml-1">kcal</span>
              </p>
              <div className="mt-3">
                <StatusBadge status={dashboardData?.progress_status} />
              </div>
            </div>
            <div className="-mb-0.5">
              <Sparkline trend={trend === "up" ? "flat" : trend} />
            </div>
          </div>

          {/* Card: Perfil */}
          <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl overflow-hidden">
            <div className="p-5 pb-3">
              <div className="flex items-start justify-between mb-4">
                <p className="text-xs text-[#666] uppercase tracking-wide font-medium">Seu Perfil</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8000D]/10">
                  <User size={18} className="text-[#E8000D]" strokeWidth={1.5} />
                </div>
              </div>
              <div className="space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-[#666]">Peso</span>
                  <span className="text-sm text-white font-semibold tabular-nums">{dashboardData?.user_weight ?? "—"} kg</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-[#666]">Idade</span>
                  <span className="text-sm text-white font-semibold tabular-nums">{dashboardData?.user_age ?? "—"} anos</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-[#666]">Registros</span>
                  <span className="text-sm text-white font-semibold tabular-nums">{dashboardData?.entries_today ?? 0} hoje</span>
                </div>
                <div className="pt-2 border-t border-[#2A2A2A]">
                  <span className="text-[11px] text-[#666] leading-relaxed">
                    {dashboardData?.user_goals || "Sem objetivo definido"}
                  </span>
                </div>
              </div>
            </div>
            <div className="px-5 pb-4">
              <div className="h-1.5 w-full bg-[#2A2A2A] rounded-full overflow-hidden">
                <div className="h-full w-2/3 bg-gradient-to-r from-[#E8000D] to-[#E8000D]/40 rounded-full" />
              </div>
            </div>
          </div>
        </div>

        {/* Motivação e Dica */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#1E1E1E] border border-[#2A2A2A] border-l-2 border-l-[#E8000D] rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <MessageSquare size={14} className="text-[#E8000D]" strokeWidth={1.5} />
              <p className="text-xs text-[#666] uppercase tracking-wide font-medium">Motivação</p>
            </div>
            <p className="text-white text-sm leading-relaxed">
              {dashboardData?.ai_motivation || "Continue sua jornada! Cada passo conta para alcançar seus objetivos."}
            </p>
          </div>
          <div className="bg-[#1E1E1E] border border-[#2A2A2A] border-l-2 border-l-[#E8000D]/50 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb size={14} className="text-[#E8000D]/70" strokeWidth={1.5} />
              <p className="text-xs text-[#666] uppercase tracking-wide font-medium">Dica do Dia</p>
            </div>
            <p className="text-white text-sm leading-relaxed">
              {dashboardData?.quick_tip || "Beba água regularmente para manter-se hidratado e auxiliar no metabolismo."}
            </p>
          </div>
        </div>

        {/* Projeção */}
        {dashboardData?.progress_status && (
          <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs text-[#666] uppercase tracking-wide font-medium">Projeção da Meta</p>
              <StatusBadge status={dashboardData.progress_status} />
            </div>
            <div className="bg-[#181818] rounded-xl p-4">
              <p className="text-sm font-semibold text-white mb-1.5">
                {dashboardData.user_goals.includes("emagrecimento")
                  ? "Meta de Emagrecimento"
                  : dashboardData.user_goals.includes("ganho")
                  ? "Meta de Ganho de Peso"
                  : "Meta de Manutenção"}
              </p>
              <p className="text-sm text-[#999] leading-relaxed">
                {dashboardData.user_goals.includes("emagrecimento")
                  ? dashboardData.progress_status === "on_track"
                    ? "Mantendo esse ritmo, você pode perder até 0,5kg esta semana. Continue assim."
                    : dashboardData.progress_status === "ahead"
                    ? "Excelente! No ritmo atual, você pode perder 0,5–0,7kg esta semana."
                    : "Ajuste necessário: mantenha o déficit calórico para perder 0,3–0,5kg esta semana."
                  : dashboardData.user_goals.includes("ganho")
                  ? dashboardData.progress_status === "on_track"
                    ? "Perfeito! Continue assim e você pode ganhar 0,3–0,5kg de massa esta semana."
                    : dashboardData.progress_status === "ahead"
                    ? "Excelente! No ritmo atual, ganho de 0,4–0,6kg esta semana é possível."
                    : "Aumente a ingestão calórica para atingir ganho de 0,2–0,4kg esta semana."
                  : dashboardData.progress_status === "on_track"
                  ? "Perfeito! Você está mantendo seu peso atual com sucesso."
                  : "Ajuste sua ingestão para manter o equilíbrio."}
              </p>
            </div>
            <div className="flex justify-between items-center mt-4 pt-3 border-t border-[#2A2A2A]">
              <span className="text-xs text-[#666]">
                {dashboardData?.current_date || new Date().toLocaleDateString("pt-BR")}
              </span>
            </div>
          </div>
        )}

        {/* Ações Rápidas */}
        <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl p-5">
          <p className="text-xs text-[#666] uppercase tracking-wide font-medium mb-4">Ações Rápidas</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { href: "/calculadora", icon: <Camera size={22} strokeWidth={1.5} />, label: "Analisar Alimento" },
              { href: "/receitas",    icon: <Utensils size={22} strokeWidth={1.5} />, label: "Receitas" },
              { href: "/personal-trainer", icon: <Zap size={22} strokeWidth={1.5} />, label: "Treinos" },
              { href: "/objetivos",  icon: <Target size={22} strokeWidth={1.5} />, label: "Objetivos" },
            ].map(({ href, icon, label }) => (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-3 rounded-xl border border-[#2A2A2A] bg-[#181818] p-4 text-center transition-all hover:border-[#E8000D]/40 hover:bg-[#1E1E1E] active:scale-[0.97]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8000D]/10 text-[#E8000D]">
                  {icon}
                </div>
                <span className="text-xs font-medium text-white leading-tight">{label}</span>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </main>
  );
}
