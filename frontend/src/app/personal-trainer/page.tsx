"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const STORAGE_KEY = "genesis.auth.token";

const DAY_ORDER = ["segunda", "terca", "quarta", "quinta", "sexta"];

interface WorkoutDay {
  id: string;
  day_of_week: string;
  focus: string;
  exercises: { id: string }[];
}

interface WorkoutPlan {
  id: string;
  created_at: string;
  days: WorkoutDay[];
}

function decodeJWT(token: string): Record<string, string> | null {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default function PersonalTrainerPage() {
  const router = useRouter();
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasPlan, setHasPlan] = useState(false);

  const fetchPlan = useCallback(async () => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!token) {
      router.push("/");
      return;
    }

    try {
      setIsLoading(true);
      const res = await fetch("/api/workout-plans/active", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (res.status === 404) {
        setHasPlan(false);
        setPlan(null);
        return;
      }

      if (res.status === 401) {
        // Expired or invalid token - clear it and redirect to login
        localStorage.removeItem(STORAGE_KEY);
        router.push("/");
        return;
      }

      if (!res.ok) {
        // Other errors (500, etc.) - show nothing but do NOT hide an existing plan
        console.error("fetchPlan error:", res.status);
        return;
      }

      const data = await res.json();
      setPlan(data);
      setHasPlan(true);
    } catch (err) {
      console.error('fetchPlan network error:', err);
      // Network error - preserve existing plan state
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchPlan();
  }, [fetchPlan]);

  const handleGeneratePlan = async () => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!token) {
      router.push("/");
      return;
    }

    const payload = decodeJWT(token);
    const userId = payload?.user_id || "";

    setIsGenerating(true);

    try {
      // Create a new thread
      const threadRes = await fetch("/api/threads", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!threadRes.ok) {
        throw new Error("Falha ao criar conversa");
      }

      const threadData = await threadRes.json();
      const threadId = threadData.thread?.thread_id || threadData.thread_id;

      if (!threadId) {
        throw new Error("ID da conversa não encontrado");
      }

      // Stream the agent run using the existing stream route format
      const streamRes = await fetch(`/api/threads/${threadId}/stream`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          content: "Gere meu plano de treino semanal personalizado",
          model: "google/gemini-2.5-flash",
          useTavily: false,
          pageContext: `user_id:${userId}`,
        }),
      });

      // Drain the stream to completion
      if (streamRes.body) {
        const reader = streamRes.body.getReader();
        while (true) {
          const { done } = await reader.read();
          if (done) break;
        }
      }

      // Reload plan after generation
      await fetchPlan();
    } catch {
      // Even on error, try to reload
      await fetchPlan();
    } finally {
      setIsGenerating(false);
    }
  };

  if (isLoading) {
    return (
      <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
        <div className="mb-8">
          <div className="h-8 w-48 bg-white/10 rounded animate-pulse mb-2" />
          <div className="h-4 w-64 bg-white/10 rounded animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-white/10 bg-white/5 p-6 animate-pulse"
            >
              <div className="h-3 w-16 bg-white/10 rounded mb-3" />
              <div className="h-5 w-32 bg-white/10 rounded mb-2" />
              <div className="h-3 w-20 bg-white/10 rounded mb-6" />
              <div className="h-4 w-24 bg-white/10 rounded" />
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (isGenerating) {
    return (
      <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-12 h-12 border-4 border-[#1086ad]/30 border-t-[#1086ad] rounded-full animate-spin mb-6" />
          <h2
            className="text-2xl font-bold text-white mb-2"
            style={{ fontFamily: "var(--font-condensed, sans-serif)" }}
          >
            Gerando seu plano personalizado com IA...
          </h2>
          <p className="text-[#9ba3c0]">
            Isso pode levar alguns instantes
          </p>
        </div>
      </main>
    );
  }

  if (!hasPlan || !plan) {
    return (
      <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-6xl mb-6">&#127947;</div>
          <h2
            className="text-3xl font-bold text-white mb-3"
            style={{ fontFamily: "var(--font-condensed, sans-serif)" }}
          >
            Nenhum plano de treino
          </h2>
          <p className="text-[#9ba3c0] mb-8 leading-relaxed">
            Seu plano semanal personalizado será gerado pela IA com base no seu
            perfil.
          </p>
          <button
            onClick={handleGeneratePlan}
            className="px-8 py-3 rounded-2xl bg-[#1086ad] hover:bg-[#0d6b87] text-white font-semibold transition-colors"
          >
            Gerar Meu Plano
          </button>
        </div>
      </main>
    );
  }

  const sortedDays = [...plan.days].sort(
    (a, b) => DAY_ORDER.indexOf(a.day_of_week) - DAY_ORDER.indexOf(b.day_of_week)
  );

  return (
    <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
      <div className="mb-8">
        <h1
          className="text-3xl font-bold text-white"
          style={{ fontFamily: "var(--font-condensed, sans-serif)" }}
        >
          Seu Plano Semanal
        </h1>
        <p className="text-[#9ba3c0] text-sm mt-1">
          Clique no dia para ver os exercícios
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-10">
        {sortedDays.map((day) => (
          <Link
            key={day.id}
            href={`/personal-trainer/${day.day_of_week}`}
            className="rounded-2xl border border-white/10 bg-white/5 hover:border-[#1086ad]/50 hover:bg-white/10 transition-all cursor-pointer p-6 flex flex-col gap-3 no-underline"
          >
            <span className="text-[#1086ad] text-xs font-bold uppercase tracking-widest">
              {day.day_of_week}
            </span>
            <span
              className="text-white text-xl font-semibold"
              style={{ fontFamily: "var(--font-condensed, sans-serif)" }}
            >
              {day.focus}
            </span>
            <span className="text-[#9ba3c0] text-sm">
              {day.exercises.length} exercício{day.exercises.length !== 1 ? "s" : ""}
            </span>
            <span className="mt-auto text-sm text-[#1086ad] hover:text-white transition-colors flex items-center gap-1">
              Ver treino &#8594;
            </span>
          </Link>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-6 border-t border-white/10">
        <p className="text-[#9ba3c0] text-sm">
          Plano criado em {formatDate(plan.created_at)}
        </p>
        <button
          onClick={handleGeneratePlan}
          className="text-sm text-[#9ba3c0] hover:text-[#1086ad] transition-colors underline"
        >
          Gerar Novo Plano
        </button>
      </div>
    </main>
  );
}
