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
      { value: "emagrecimento", label: "Emagrecer", icon: "fire" },
      { value: "ganho_massa", label: "Ganhar massa muscular", icon: "bolt" },
      { value: "manutencao", label: "Manter o peso", icon: "scale" },
      { value: "saude", label: "Melhorar a saúde geral", icon: "heart" },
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
      <div className="h-full flex items-center justify-center bg-[#141414]">
        <div className="w-8 h-8 border-2 border-[#E8000D] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (done) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-[#141414] px-6">
        <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl p-10 text-center max-w-md w-full">
          <div className="w-14 h-14 bg-[#E8000D]/10 border border-[#E8000D]/30 rounded-full flex items-center justify-center mx-auto mb-6 text-2xl">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-white mb-2" style={{ fontFamily: "var(--font-heading, sans-serif)" }}>
            Perfil criado!
          </h1>
          <p className="text-[#999999] mb-8 leading-relaxed">
            Seu programa foi personalizado. O Coach AI já conhece seus objetivos e vai te orientar com base no seu perfil.
          </p>
          <button
            onClick={() => router.push("/")}
            className="px-8 py-3 rounded-xl bg-[#E8000D] text-white font-semibold hover:bg-[#c40009] transition-colors"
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
    <div className="h-full overflow-y-auto bg-[#141414] flex flex-col pb-20">
      {/* Progress bar */}
      <div className="w-full h-1.5 bg-[#2A2A2A]">
        <div className="h-full bg-[#E8000D] transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>

      {/* Nav */}
      <div className="flex items-center justify-between px-6 py-4">
        <button
          onClick={handleBack}
          className={`text-[#999999] hover:text-white transition-colors text-sm flex items-center gap-1 ${step === 0 ? "invisible" : ""}`}
        >
          ← Voltar
        </button>
        <span className="text-[#999999] text-sm">{step + 1} de {STEPS.length}</span>
        <div className="w-16" />
      </div>

      {/* Step content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-28">
        <div
          className="w-full max-w-lg"
          style={{
            opacity: animating ? 0 : 1,
            transform: animating ? `translateX(${direction === "forward" ? "40px" : "-40px"})` : "translateX(0)",
            transition: "opacity 0.22s ease, transform 0.22s ease",
          }}
        >
          <h2
            className="text-2xl md:text-3xl font-bold text-white mb-2 text-center"
            style={{ fontFamily: "var(--font-heading, sans-serif)" }}
          >
            {currentStep.question}
          </h2>
          {currentStep.subtitle && (
            <p className="text-[#999999] text-center mb-8">{currentStep.subtitle}</p>
          )}

          {(currentStep.type === "single" || currentStep.type === "multiple") && (
            <div className="grid grid-cols-1 gap-3">
              {currentStep.options.map(opt => {
                const isSelected = isMultiple ? selectedMultiple.includes(opt.value) : selectedSingle === opt.value;
                return (
                  <button
                    key={opt.value}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl border transition-all text-left ${
                      isSelected
                        ? "border-[#E8000D] bg-[#E8000D]/10 text-white"
                        : "border-[#2A2A2A] bg-[#1E1E1E] text-white hover:border-[#E8000D]/40"
                    }`}
                  >
                    {opt.icon === "fire" ? (
                      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}><path d="M12 2c0 0-5 5.6-5 10a5 5 0 0010 0c0-2-1-3.5-2-4.5 0 2-1.5 3-1.5 3-.5-2-1.5-3.5-1.5-5.5 0-1.5.5-2.5 0-3z"/></svg>
                    ) : opt.icon === "bolt" ? (
                      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                    ) : opt.icon === "scale" ? (
                      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}><line x1="12" y1="3" x2="12" y2="21"/><path d="M5 9l7-6 7 6"/><path d="M3 15h18"/></svg>
                    ) : opt.icon === "heart" ? (
                      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>
                    ) : (
                      <span className="text-2xl">{opt.icon}</span>
                    )}
                    <div className="flex-1">
                      <div className="font-semibold">{opt.label}</div>
                      {opt.desc && <div className="text-xs text-[#999999] mt-0.5">{opt.desc}</div>}
                    </div>
                    {isSelected && (
                      <span className="w-6 h-6 rounded-full bg-[#E8000D] flex items-center justify-center text-xs text-white shrink-0">✓</span>
                    )}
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
              className="w-full px-5 py-4 rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] text-white text-xl text-center placeholder-[#999999] focus:outline-none focus:border-[#E8000D] transition-colors mt-4"
            />
          )}
        </div>
      </div>

      {/* CTA fixo */}
      <div className="fixed bottom-0 left-0 right-0 px-6 py-5 bg-[#141414] border-t border-[#2A2A2A]">
        <button
          onClick={handleNext}
          disabled={!canProceed() || saving}
          className={`w-full max-w-lg mx-auto block py-4 rounded-xl font-semibold text-white transition-all ${
            canProceed() && !saving
              ? "bg-[#E8000D] hover:bg-[#c40009]"
              : "bg-[#2A2A2A] text-[#999999] cursor-not-allowed"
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
