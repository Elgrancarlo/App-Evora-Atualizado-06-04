"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import ExerciseCard from "@/components/app/ExerciseCard";

const DAY_LABELS: Record<string, string> = {
  segunda: "Segunda-feira",
  terca: "Terça-feira",
  quarta: "Quarta-feira",
  quinta: "Quinta-feira",
  sexta: "Sexta-feira",
};

interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  video_url: string | null;
  order_index: number;
}

interface WorkoutDay {
  id: string;
  day_of_week: string;
  focus: string;
  exercises: Exercise[];
}

interface WorkoutPlan {
  id: string;
  created_at: string;
  days: WorkoutDay[];
}

const STORAGE_KEY = "genesis.auth.token";

export default function DiaPage() {
  const params = useParams();
  const router = useRouter();
  const dia = params.dia as string;

  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!token) {
      router.push("/");
      return;
    }

    const fetchPlan = async () => {
      try {
        setIsLoading(true);
        const res = await fetch("/api/workout-plans/active", {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        if (!res.ok) {
          if (res.status === 404) {
            setError("Nenhum plano de treino encontrado");
          } else {
            setError(`Erro ao carregar plano: ${res.status}`);
          }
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

  const dayLabel = DAY_LABELS[dia] || dia;

  if (isLoading) {
    return (
      <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
        <Link
          href="/personal-trainer"
          className="text-[#9ba3c0] hover:text-white flex items-center gap-2 mb-6 transition-colors"
        >
          &#8592; Voltar ao plano
        </Link>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden mb-4 animate-pulse">
              <div className="px-5 py-4 border-b border-white/10">
                <div className="h-3 w-20 bg-white/10 rounded mb-2" />
                <div className="h-5 w-40 bg-white/10 rounded" />
              </div>
              <div className="w-full bg-black/40 min-h-[160px]" />
              <div className="px-5 py-4 flex gap-3">
                <div className="h-7 w-20 bg-white/10 rounded-full" />
                <div className="h-7 w-16 bg-white/10 rounded-full" />
                <div className="h-7 w-24 bg-white/10 rounded-full" />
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
        <Link
          href="/personal-trainer"
          className="text-[#9ba3c0] hover:text-white flex items-center gap-2 mb-6 transition-colors"
        >
          &#8592; Voltar ao plano
        </Link>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="text-5xl mb-4">&#9888;</div>
          <p className="text-[#9ba3c0] mb-4">{error}</p>
          <Link
            href="/personal-trainer"
            className="text-[#1086ad] hover:text-white transition-colors underline"
          >
            Voltar ao plano
          </Link>
        </div>
      </main>
    );
  }

  const workoutDay = plan?.days.find((d) => d.day_of_week === dia);

  if (!workoutDay) {
    return (
      <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
        <Link
          href="/personal-trainer"
          className="text-[#9ba3c0] hover:text-white flex items-center gap-2 mb-6 transition-colors"
        >
          &#8592; Voltar ao plano
        </Link>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="text-5xl mb-4">&#128197;</div>
          <h2 className="text-xl font-bold text-white mb-2">Dia não encontrado</h2>
          <p className="text-[#9ba3c0] mb-4">
            Não há treino cadastrado para <strong>{dayLabel}</strong>.
          </p>
          <Link
            href="/personal-trainer"
            className="text-[#1086ad] hover:text-white transition-colors underline"
          >
            Voltar ao plano semanal
          </Link>
        </div>
      </main>
    );
  }

  const sortedExercises = [...workoutDay.exercises].sort(
    (a, b) => a.order_index - b.order_index
  );

  return (
    <main className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 text-white p-6">
      <Link
        href="/personal-trainer"
        className="text-[#9ba3c0] hover:text-white flex items-center gap-2 mb-6 transition-colors"
      >
        &#8592; Voltar ao plano
      </Link>

      <div className="mb-8">
        <h1
          className="text-3xl font-bold text-white"
          style={{ fontFamily: "var(--font-condensed, sans-serif)" }}
        >
          {dayLabel}
        </h1>
        <p className="text-[#1086ad] text-lg mt-1">{workoutDay.focus}</p>
        <p className="text-[#9ba3c0] text-sm mt-1">
          {sortedExercises.length} exercício{sortedExercises.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div>
        {sortedExercises.map((exercise) => (
          <ExerciseCard
            key={exercise.id}
            name={exercise.name}
            sets={exercise.sets}
            reps={exercise.reps}
            rest_seconds={exercise.rest_seconds}
            video_url={exercise.video_url}
            order_index={exercise.order_index}
          />
        ))}
      </div>
    </main>
  );
}
