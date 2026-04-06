"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao criar conta");
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#141414]">
        <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl p-8 text-center max-w-sm w-full mx-4">
          <div className="w-12 h-12 bg-green-500/10 border border-green-500/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className="text-white font-semibold text-lg mb-1">Conta criada com sucesso!</p>
          <p className="text-[#999999] text-sm">Redirecionando para o login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#141414] flex items-center justify-center p-4">
      <div className="w-full max-w-sm sm:max-w-md">

        {/* Brand */}
        <div className="text-center mb-8">
          <h1
            className="text-3xl font-black uppercase text-white tracking-tight"
            style={{ fontFamily: "var(--font-heading, sans-serif)" }}
          >
            Coach AI
          </h1>
          <p className="text-[#999999] text-sm mt-1">Crie sua conta e comece agora</p>
        </div>

        {/* Card */}
        <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl p-8 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-white">Criar Conta</h2>
            <p className="text-[#999999] text-sm mt-1">Preencha seus dados para continuar</p>
          </div>

          {error && (
            <div className="bg-[#E8000D]/10 border border-[#E8000D]/30 text-red-300 px-4 py-3 rounded-xl text-sm">
              {error}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-[#999999] mb-1.5">
                Nome completo
              </label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-3 bg-[#1C1C1C] border border-[#2A2A2A] rounded-xl text-white placeholder-[#999999] focus:outline-none focus:border-[#E8000D] transition-colors text-[16px]"
                placeholder="Seu nome"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#999999] mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-[#1C1C1C] border border-[#2A2A2A] rounded-xl text-white placeholder-[#999999] focus:outline-none focus:border-[#E8000D] transition-colors text-[16px]"
                placeholder="seu@email.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#999999] mb-1.5">
                Senha
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-[#1C1C1C] border border-[#2A2A2A] rounded-xl text-white placeholder-[#999999] focus:outline-none focus:border-[#E8000D] transition-colors text-[16px]"
                placeholder="Mínimo 6 caracteres"
                minLength={6}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-xl bg-[#E8000D] text-white font-semibold hover:bg-[#c40009] disabled:opacity-50 transition-colors text-[16px]"
            >
              {isLoading ? "Criando conta..." : "Criar conta"}
            </button>
          </form>

          <div className="text-center pt-2 border-t border-[#2A2A2A]">
            <p className="text-sm text-[#999999]">
              Já tem conta?{" "}
              <button
                onClick={() => router.push("/login")}
                className="font-semibold text-[#E8000D] hover:text-white transition-colors"
              >
                Fazer login
              </button>
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
