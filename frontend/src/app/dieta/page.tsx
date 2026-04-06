"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const STORAGE_KEY = "genesis.auth.token";

const DAY_ORDER = ["segunda", "terca", "quarta", "quinta", "sexta", "sabado", "domingo"];

const DAY_LABELS: Record<string, string> = {
  segunda: "Segunda",
  terca: "Terca",
  quarta: "Quarta",
  quinta: "Quinta",
  sexta: "Sexta",
  sabado: "Sabado",
  domingo: "Domingo",
};

const MEAL_LABELS: Record<string, string> = {
  cafe_da_manha: "Café",
  almoco: "Almoço",
  lanche_tarde: "Lanche",
  jantar: "Jantar",
};

interface MealItem {
  id: string;
  food_name: string;
  quantity: string;
  calories: number | null;
}

interface Meal {
  id: string;
  meal_type: string;
  meal_time: string | null;
  order_index: number;
  items: MealItem[];
}

interface MealDay {
  id: string;
  day_of_week: string;
  meals: Meal[];
}

interface MealPlan {
  id: string;
  created_at: string;
  days: MealDay[];
}

function decodeJWT(token: string): Record<string, string> | null {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64).split("").map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return dateStr;
  }
}

export default function DietaPage() {
  const router = useRouter();
  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasPlan, setHasPlan] = useState(false);

  const fetchPlan = useCallback(async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!token) { router.push("/"); return; }
    try {
      setIsLoading(true);
      const res = await fetch("/api/meal-plans/active", {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (res.status === 404) { setHasPlan(false); setPlan(null); return; }
      if (res.status === 401) { localStorage.removeItem(STORAGE_KEY); router.push("/"); return; }
      if (!res.ok) { console.error("fetchPlan error:", res.status); return; }
      const data = await res.json();
      setPlan(data);
      setHasPlan(true);
    } catch (err) {
      console.error("fetchPlan network error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => { fetchPlan(); }, [fetchPlan]);

  const handleGeneratePlan = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!token) { router.push("/"); return; }
    const payload = decodeJWT(token);
    const userId = payload?.user_id || "";
    setIsGenerating(true);
    try {
      const threadRes = await fetch("/api/threads", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      if (!threadRes.ok) throw new Error("Falha ao criar conversa");
      const threadData = await threadRes.json();
      const threadId = threadData.thread?.thread_id || threadData.thread_id;
      if (!threadId) throw new Error("ID da conversa não encontrado");
      const streamRes = await fetch(`/api/threads/${threadId}/stream`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          content: "Gere meu plano alimentar semanal personalizado",
          model: "google/gemini-2.5-flash",
          useTavily: false,
          pageContext: `user_id:${userId} | Você é especialista em nutrição. Use a ferramenta generate_meal_plan quando o usuário pedir para gerar seu plano alimentar semanal. O plano será salvo automaticamente.`,
        }),
      });
      if (streamRes.body) {
        const reader = streamRes.body.getReader();
        while (true) { const { done } = await reader.read(); if (done) break; }
      }
      await fetchPlan();
    } catch {
      await fetchPlan();
    } finally {
      setIsGenerating(false);
    }
  };

  if (isLoading) {
    return (
      <main className="h-full overflow-y-auto bg-[#141414] text-white p-6">
        <div className="mb-8">
          <div className="h-8 w-56 bg-[#2A2A2A] rounded animate-pulse mb-2" />
          <div className="h-4 w-64 bg-[#2A2A2A] rounded animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1,2,3,4,5,6,7].map((i) => (
            <div key={i} className="rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-6 animate-pulse">
              <div className="h-3 w-16 bg-[#2A2A2A] rounded mb-3" />
              <div className="space-y-2">
                {[1,2,3,4].map((j) => <div key={j} className="h-3 w-full bg-[#2A2A2A] rounded" />)}
              </div>
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (isGenerating) {
    return (
      <main className="h-full overflow-y-auto bg-[#141414] text-white p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-12 h-12 border-4 border-[#E8000D]/30 border-t-[#E8000D] rounded-full animate-spin mb-6" />
          <h2 className="text-2xl font-bold text-white mb-2" style={{ fontFamily: "var(--font-heading, sans-serif)" }}>
            Criando seu plano alimentar...
          </h2>
          <p className="text-[#999999]">Seu Coach está preparando sua dieta personalizada</p>
        </div>
      </main>
    );
  }

  if (!hasPlan || !plan) {
    return (
      <main className="h-full overflow-y-auto bg-[#141414] text-white p-6 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl flex items-center justify-center mx-auto mb-6 text-3xl">
            🥗
          </div>
          <h2 className="text-3xl font-bold text-white mb-3" style={{ fontFamily: "var(--font-heading, sans-serif)" }}>
            Nenhum plano alimentar
          </h2>
          <p className="text-[#999999] mb-8 leading-relaxed">
            Gere seu plano alimentar semanal personalizado com base no seu perfil, objetivos e restrições alimentares.
          </p>
          <button
            onClick={handleGeneratePlan}
            className="px-8 py-3 rounded-xl bg-[#E8000D] hover:bg-[#c40009] text-white font-semibold transition-colors"
          >
            Gerar Meu Plano Alimentar
          </button>
        </div>
      </main>
    );
  }

  const sortedDays = [...plan.days].sort(
    (a, b) => DAY_ORDER.indexOf(a.day_of_week) - DAY_ORDER.indexOf(b.day_of_week)
  );

  return (
    <main className="h-full overflow-y-auto bg-[#141414] text-white p-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-black uppercase text-white" style={{ fontFamily: "var(--font-heading, sans-serif)" }}>
          Plano Alimentar
        </h1>
        <p className="text-[#999999] text-sm mt-1">Clique no dia para ver as refeições completas</p>
      </div>

      {/* Grid de dias */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-10">
        {sortedDays.map((day) => {
          const mealsSorted = [...day.meals].sort((a, b) => a.order_index - b.order_index);
          return (
            <Link
              key={day.id}
              href={`/dieta/${day.day_of_week}`}
              className="rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] hover:border-[#E8000D]/50 transition-all cursor-pointer p-5 flex flex-col gap-3 no-underline group"
            >
              <span className="text-[#E8000D] text-xs font-bold uppercase tracking-wide">
                {DAY_LABELS[day.day_of_week] || day.day_of_week}
              </span>
              <div className="space-y-1.5">
                {mealsSorted.map((meal) => (
                  <div key={meal.id} className="flex items-start gap-2">
                    <span className="text-[10px] text-[#999999] mt-0.5 w-14 shrink-0">
                      {MEAL_LABELS[meal.meal_type] || meal.meal_type}
                    </span>
                    <span className="text-xs text-white/70 line-clamp-1">
                      {meal.items.slice(0, 2).map(i => i.food_name).join(", ")}
                      {meal.items.length > 2 ? ` +${meal.items.length - 2}` : ""}
                    </span>
                  </div>
                ))}
              </div>
              <span className="mt-auto text-sm text-[#E8000D] group-hover:text-white transition-colors flex items-center gap-1">
                Ver refeições →
              </span>
            </Link>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-6 border-t border-[#2A2A2A]">
        <p className="text-[#999999] text-sm">Plano criado em {formatDate(plan.created_at)}</p>
        <button
          onClick={handleGeneratePlan}
          className="text-sm text-[#999999] hover:text-[#E8000D] transition-colors underline"
        >
          Gerar Novo Plano
        </button>
      </div>
    </main>
  );
}
