"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

const STORAGE_KEY = "genesis.auth.token";

const STEPS = [
  {
    id: "goal",
    question: "Qual é o seu principal objetivo?",
    subtitle: "Isso vai personalizar todo o seu programa",
    type: "single" as const,
    options: [
      { value: "emagrecimento", label: "Emagrecer", icon: "🔥" },
      { value: "ganho_massa", label: "Ganhar massa muscular", icon: "💪" },
      { value: "manutencao", label: "Manter o peso", icon: "⚖️" },
      { value: "saude", label: "Melhorar a saúde geral", icon: "❤️" },
    ],
  },
  {
    id: "activity_level",
    question: "Qual é o seu nível de atividade física?",
    subtitle: "Considere sua rotina das últimas 4 semanas",
    type: "single" as const,
    options: [
      { value: "sedentario", label: "Sedentário", icon: "🛋️", desc: "Pouco ou nenhum exercício" },
      { value: "leve", label: "Levemente ativo", icon: "🚶", desc: "1-3 dias por semana" },
      { value: "moderado", label: "Moderadamente ativo", icon: "🏃", desc: "3-5 dias por semana" },
      { value: "ativo", label: "Muito ativo", icon: "⚡", desc: "6-7 dias por semana" },
      { value: "muito_ativo", label: "Extremamente ativo", icon: "🏆", desc: "Atleta ou trabalho físico" },
    ],
  },
  {
    id: "dietary_restrictions",
    question: "Você tem restrições alimentares?",
    subtitle: "Selecione todas que se aplicam",
    type: "multiple" as const,
    options: [
      { value: "nenhuma", label: "Nenhuma", icon: "✅" },
      { value: "vegetariano", label: "Vegetariano", icon: "🥗" },
      { value: "vegano", label: "Vegano", icon: "🌱" },
      { value: "lactose", label: "Intolerante à lactose", icon: "🥛" },
      { value: "gluten", label: "Intolerante ao glúten", icon: "🌾" },
      { value: "outro", label: "Outro", icon: "📝" },
    ],
  },
  {
    id: "name",
    question: "Qual é o seu nome?",
    subtitle: "Como devo te chamar?",
    type: "text" as const,
    placeholder: "Digite seu nome",
    options: [],
  },
  {
    id: "age",
    question: "Qual é a sua idade?",
    subtitle: "Usaremos para calcular sua meta calórica",
    type: "number" as const,
    placeholder: "Ex: 28",
    options: [],
  },
  {
    id: "sex",
    question: "Qual é o seu sexo biológico?",
    subtitle: "Necessário para o cálculo do metabolismo basal",
    type: "single" as const,
    options: [
      { value: "masculino", label: "Masculino", icon: "👨" },
      { value: "feminino", label: "Feminino", icon: "👩" },
    ],
  },
  {
    id: "weight",
    question: "Qual é o seu peso atual?",
    subtitle: "Em quilogramas (kg)",
    type: "number" as const,
    placeholder: "Ex: 75",
    options: [],
  },
  {
    id: "height",
    question: "Qual é a sua altura?",
    subtitle: "Em centímetros (cm)",
    type: "number" as const,
    placeholder: "Ex: 175",
    options: [],
  },
];

type StepOption = { value: string; label: string; icon: string; desc?: string };
type StepDef = {
  id: string;
  question: string;
  subtitle: string;
  type: "single" | "multiple" | "text" | "number";
  options: StepOption[];
  placeholder?: string;
};
type Answers = Record<string, string | string[] | number>;

function decodeJWT(token: string): Record<string, string> | null {
  try {
    const b = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(atob(b).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")));
  } catch { return null; }
}

export default function ObjetivosPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [textInput, setTextInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [existing, setExisting] = useState<Record<string, unknown> | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [animating, setAnimating] = useState(false);
  const [direction, setDirection] = useState<"forward" | "back">("forward");

  const getToken = () => typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;

  useEffect(() => {
    const token = getToken();
    if (!token) { setLoadingProfile(false); return; }
    fetch("/api/profiles/", { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data && data.length > 0) setExisting(data[0]);
        setLoadingProfile(false);
      })
      .catch(() => setLoadingProfile(false));
  }, []);

  const currentStep = STEPS[step] as StepDef;
  const progress = (step / STEPS.length) * 100;

  const canProceed = useCallback(() => {
    if (currentStep.type === "single") return !!answers[currentStep.id];
    if (currentStep.type === "multiple") return Array.isArray(answers[currentStep.id]) && (answers[currentStep.id] as string[]).length > 0;
    if (currentStep.type === "text" || currentStep.type === "number") return textInput.trim() !== "";
    return false;
  }, [currentStep, answers, textInput]);

  const handleSelect = (value: string) => {
    if (currentStep.type === "single") {
      setAnswers(prev => ({ ...prev, [currentStep.id]: value }));
    } else if (currentStep.type === "multiple") {
      setAnswers(prev => {
        const cur = (prev[currentStep.id] as string[]) || [];
        if (value === "nenhuma") return { ...prev, [currentStep.id]: ["nenhuma"] };
        const without = cur.filter(v => v !== "nenhuma");
        return { ...prev, [currentStep.id]: without.includes(value) ? without.filter(v => v !== value) : [...without, value] };
      });
    }
  };

  const transition = (newStep: number, dir: "forward" | "back") => {
    setAnimating(true);
    setDirection(dir);
    setTimeout(() => {
      setStep(newStep);
      const s = STEPS[newStep] as StepDef;
      setTextInput(s.type === "text" || s.type === "number" ? String(answers[s.id] ?? "") : "");
      setAnimating(false);
    }, 220);
  };

  const handleNext = () => {
    let updatedAnswers = answers;
    if (currentStep.type === "text" || currentStep.type === "number") {
      const val = currentStep.type === "number" ? parseFloat(textInput) : textInput.trim();
      updatedAnswers = { ...answers, [currentStep.id]: val };
      setAnswers(updatedAnswers);
    }
    if (step < STEPS.length - 1) {
      transition(step + 1, "forward");
    } else {
      handleSubmit(updatedAnswers);
    }
  };

  const handleBack = () => { if (step > 0) transition(step - 1, "back"); };

  const handleSubmit = async (finalAnswers: Answers = answers) => {
    setSaving(true);
    const token = getToken();
    if (!token) return;

    const goals: string[] = [];
    if (finalAnswers.goal) goals.push(finalAnswers.goal as string);

    const body = {
      name: String(finalAnswers.name || ""),
      age: Number(finalAnswers.age) || 0,
      weight: Number(finalAnswers.weight) || 0,
      height: Number(finalAnswers.height) || 0,
      sex: String(finalAnswers.sex || ""),
      activity_level: String(finalAnswers.activity_level || ""),
      goals,
      dietary_restrictions: (finalAnswers.dietary_restrictions as string[]) || [],
      medical_conditions: [],
    };

    try {
      const url = existing ? `/api/profiles/${existing.id}` : "/api/profiles/";
      const method = existing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      if (res.ok) setDone(true);
      else setSaving(false);
    } catch {
      setSaving(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="h-full flex items-center justify-center bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95">
        <div className="w-8 h-8 border-2 border-[#1086ad] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (done) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 px-6 overflow-y-auto">
        <div className="text-center max-w-md">
          <div className="text-6xl mb-6">🎉</div>
          <h1 className="text-3xl font-bold text-white mb-3" style={{ fontFamily: "var(--font-condensed, sans-serif)" }}>
            Perfil criado!
          </h1>
          <p className="text-[#9ba3c0] mb-8">
            Seu programa foi personalizado. O Coach AI já conhece seus objetivos e vai te orientar com base no seu perfil.
          </p>
          <button
            onClick={() => router.push("/")}
            className="px-8 py-3 rounded-xl bg-[#1086ad] text-white font-semibold hover:bg-[#0d6f8e] transition-colors"
          >
            Ver meu dashboard
          </button>
        </div>
      </div>
    );
  }

  const isMultiple = currentStep.type === "multiple";
  const selectedMultiple = (answers[currentStep.id] as string[]) || [];
  const selectedSingle = answers[currentStep.id] as string;

  return (
    <div className="h-full overflow-y-auto bg-gradient-to-b from-[#111a32]/90 via-[#0c1324]/92 to-[#080f1b]/95 flex flex-col pb-20">
      <div className="w-full h-1 bg-white/10">
        <div className="h-full bg-[#1086ad] transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>

      <div className="flex items-center justify-between px-6 py-4">
        <button
          onClick={handleBack}
          className={`text-[#9ba3c0] hover:text-white transition-colors text-sm flex items-center gap-1 ${step === 0 ? "invisible" : ""}`}
        >
          ← Voltar
        </button>
        <span className="text-[#9ba3c0] text-sm">{step + 1} de {STEPS.length}</span>
        <div className="w-16" />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-28">
        <div
          className="w-full max-w-lg"
          style={{
            opacity: animating ? 0 : 1,
            transform: animating ? `translateX(${direction === "forward" ? "40px" : "-40px"})` : "translateX(0)",
            transition: "opacity 0.22s ease, transform 0.22s ease",
          }}
        >
          <h2 className="text-2xl md:text-3xl font-bold text-white mb-2 text-center" style={{ fontFamily: "var(--font-condensed, sans-serif)" }}>
            {currentStep.question}
          </h2>
          {currentStep.subtitle && (
            <p className="text-[#9ba3c0] text-center mb-8">{currentStep.subtitle}</p>
          )}

          {(currentStep.type === "single" || currentStep.type === "multiple") && (
            <div className="grid grid-cols-1 gap-3">
              {currentStep.options.map(opt => {
                const isSelected = isMultiple ? selectedMultiple.includes(opt.value) : selectedSingle === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl border transition-all text-left ${
                      isSelected
                        ? "border-[#1086ad] bg-[#1086ad]/15 text-white"
                        : "border-white/10 bg-white/5 text-[#dfdecf] hover:border-white/30 hover:bg-white/10"
                    }`}
                  >
                    <span className="text-2xl">{opt.icon}</span>
                    <div className="flex-1">
                      <div className="font-semibold">{opt.label}</div>
                      {opt.desc && <div className="text-xs text-[#9ba3c0] mt-0.5">{opt.desc}</div>}
                    </div>
                    {isSelected && <span className="text-[#1086ad] text-lg">✓</span>}
                  </button>
                );
              })}
            </div>
          )}

          {(currentStep.type === "text" || currentStep.type === "number") && (
            <input
              type={currentStep.type === "number" ? "number" : "text"}
              value={textInput}
              onChange={e => setTextInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && textInput.trim()) handleNext(); }}
              placeholder={currentStep.placeholder}
              autoFocus
              className="w-full px-5 py-4 rounded-2xl bg-white/5 border border-white/15 text-white text-xl text-center placeholder-[#9ba3c0] focus:outline-none focus:border-[#1086ad] transition-colors mt-4"
            />
          )}
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 px-6 py-5 bg-gradient-to-t from-[#080f1b] via-[#080f1b]/90 to-transparent">
        <button
          onClick={handleNext}
          disabled={!canProceed() || saving}
          className={`w-full max-w-lg mx-auto block py-4 rounded-2xl font-semibold text-white transition-all ${
            canProceed() && !saving
              ? "bg-[#1086ad] hover:bg-[#0d6f8e] shadow-lg shadow-[#1086ad]/20"
              : "bg-white/10 text-[#9ba3c0] cursor-not-allowed"
          }`}
        >
          {saving ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              Salvando...
            </span>
          ) : step === STEPS.length - 1 ? "Concluir e salvar perfil" : "Continuar →"}
        </button>
      </div>
    </div>
  );
}
