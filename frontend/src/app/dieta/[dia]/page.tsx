"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

const STORAGE_KEY = "genesis.auth.token";

const DAY_LABELS: Record<string, string> = {
  segunda: "Segunda-feira", terca: "Terça-feira", quarta: "Quarta-feira",
  quinta: "Quinta-feira", sexta: "Sexta-feira", sabado: "Sábado", domingo: "Domingo",
};

const MEAL_LABELS: Record<string, string> = {
  cafe_da_manha: "Café da manhã",
  almoco: "Almoço",
  lanche_tarde: "Lanche da tarde",
  jantar: "Jantar",
};

const MEAL_ICONS: Record<string, string> = {
  cafe_da_manha: "☕",
  almoco: "🍽️",
  lanche_tarde: "🥪",
  jantar: "🌙",
};

interface MealItem {
  id: string;
  food_name: string;
  quantity: string;
  calories: number | null;
  proteins: number | null;
  carbs: number | null;
  fats: number | null;
  substitutions: string[];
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
  days: MealDay[];
}

export default function DietaDiaPage() {
  const params = useParams();
  const router = useRouter();
  const dia = params.dia as string;

  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedSubs, setExpandedSubs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!token) { router.push("/"); return; }

    const fetchPlan = async () => {
      try {
        setIsLoading(true);
        const res = await fetch("/api/meal-plans/active", {
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        });
        if (!res.ok) {
          setError(res.status === 404 ? "Nenhum plano alimentar encontrado" : `Erro ${res.status}`);
          return;
        }
        const data = await res.json();
        setPlan(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro desconhecido");
      } finally {
        setIsLoading(false);
      }
    };
    fetchPlan();
  }, [router]);

  const toggleSubs = (itemId: string) =>
    setExpandedSubs((prev) => ({ ...prev, [itemId]: !prev[itemId] }));

  const dayLabel = DAY_LABELS[dia] || dia;

  if (isLoading) {
    return (
      <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
        <Link href="/dieta" className="text-[#9ba3c0] hover:text-white flex items-center gap-2 mb-6 transition-colors">
          ← Voltar ao plano
        </Link>
        <div className="space-y-4">
          {[1,2,3,4].map((i) => (
            <div key={i} className="rounded-2xl border border-white/10 bg-white/5 p-5 animate-pulse">
              <div className="h-5 w-32 bg-white/10 rounded mb-3" />
              <div className="space-y-2">
                {[1,2,3].map((j) => <div key={j} className="h-3 w-full bg-white/10 rounded" />)}
              </div>
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
        <Link href="/dieta" className="text-[#9ba3c0] hover:text-white flex items-center gap-2 mb-6 transition-colors">
          ← Voltar ao plano
        </Link>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="text-5xl mb-4">⚠️</div>
          <p className="text-[#9ba3c0] mb-4">{error}</p>
          <Link href="/dieta" className="text-[#1086ad] hover:text-white transition-colors underline">
            Voltar ao plano
          </Link>
        </div>
      </main>
    );
  }

  const mealDay = plan?.days.find((d) => d.day_of_week === dia);

  if (!mealDay) {
    return (
      <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
        <Link href="/dieta" className="text-[#9ba3c0] hover:text-white flex items-center gap-2 mb-6 transition-colors">
          ← Voltar ao plano
        </Link>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="text-5xl mb-4">📅</div>
          <h2 className="text-xl font-bold text-white mb-2">Dia não encontrado</h2>
          <p className="text-[#9ba3c0] mb-4">Não há plano para <strong>{dayLabel}</strong>.</p>
          <Link href="/dieta" className="text-[#1086ad] hover:text-white transition-colors underline">
            Voltar ao plano semanal
          </Link>
        </div>
      </main>
    );
  }

  const sortedMeals = [...mealDay.meals].sort((a, b) => a.order_index - b.order_index);

  return (
    <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
      <Link href="/dieta" className="text-[#9ba3c0] hover:text-white flex items-center gap-2 mb-6 transition-colors">
        ← Voltar ao plano
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white" style={{ fontFamily: "var(--font-condensed, sans-serif)" }}>
          {dayLabel}
        </h1>
        <p className="text-[#9ba3c0] text-sm mt-1">{sortedMeals.length} refeições planejadas</p>
      </div>

      <div className="space-y-4">
        {sortedMeals.map((meal) => {
          const totalCal = meal.items.reduce((sum, item) => sum + (item.calories || 0), 0);
          const totalProt = meal.items.reduce((sum, item) => sum + (item.proteins || 0), 0);
          const totalCarbs = meal.items.reduce((sum, item) => sum + (item.carbs || 0), 0);
          const totalFats = meal.items.reduce((sum, item) => sum + (item.fats || 0), 0);

          return (
            <div key={meal.id} className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{MEAL_ICONS[meal.meal_type] || "🍴"}</span>
                  <div>
                    <h3 className="font-semibold text-white">
                      {MEAL_LABELS[meal.meal_type] || meal.meal_type}
                    </h3>
                    {meal.meal_time && (
                      <p className="text-xs text-[#9ba3c0]">{meal.meal_time}</p>
                    )}
                  </div>
                </div>
                {totalCal > 0 && (
                  <span className="text-sm font-medium text-[#1086ad]">{Math.round(totalCal)} kcal</span>
                )}
              </div>

              <div className="px-5 py-4 space-y-3">
                {meal.items.map((item) => (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-white text-sm font-medium">{item.food_name}</span>
                        <span className="text-[#9ba3c0] text-xs ml-2">{item.quantity}</span>
                      </div>
                      {item.calories != null && item.calories > 0 && (
                        <span className="text-xs text-[#9ba3c0] shrink-0">{Math.round(item.calories)} kcal</span>
                      )}
                    </div>
                    {item.substitutions && item.substitutions.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() => toggleSubs(item.id)}
                          className="text-xs text-[#1086ad]/70 hover:text-[#1086ad] transition-colors"
                        >
                          {expandedSubs[item.id] ? "▲ Ocultar substituições" : "▼ Ver substituições"}
                        </button>
                        {expandedSubs[item.id] && (
                          <ul className="mt-1 ml-3 space-y-0.5">
                            {item.substitutions.map((sub, idx) => (
                              <li key={idx} className="text-xs text-[#9ba3c0]">• {sub}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {(totalProt > 0 || totalCarbs > 0 || totalFats > 0) && (
                <div className="px-5 py-3 border-t border-white/10 flex gap-4">
                  {totalProt > 0 && (
                    <span className="text-xs text-[#9ba3c0]">P: <span className="text-white">{Math.round(totalProt)}g</span></span>
                  )}
                  {totalCarbs > 0 && (
                    <span className="text-xs text-[#9ba3c0]">C: <span className="text-white">{Math.round(totalCarbs)}g</span></span>
                  )}
                  {totalFats > 0 && (
                    <span className="text-xs text-[#9ba3c0]">G: <span className="text-white">{Math.round(totalFats)}g</span></span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
