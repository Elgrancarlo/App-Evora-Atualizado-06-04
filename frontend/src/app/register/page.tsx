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
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#05080f] via-[#0b1324] to-[#111a2d]">
        <div className="p-8 text-center">
          <div className="text-green-400 text-xl mb-4">Conta criada com sucesso!</div>
          <div className="text-white/60">Redirecionando para o login...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#05080f] via-[#0b1324] to-[#111a2d] flex items-center justify-center p-4">
      <div className="w-full max-w-sm mx-4 sm:max-w-md sm:mx-auto space-y-8 bg-[#0f1f38] rounded-2xl border border-white/10 shadow-[0_25px_80px_rgba(0,0,0,0.6)] p-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-white">
            Criar Conta
          </h2>
          <p className="mt-2 text-center text-sm text-white/60">
            Crie sua conta no Coach AI
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/40 text-red-300 px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-white/70">
              Nome completo
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-white/10 rounded-lg bg-[#0a1628] text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#1086ad]/70 focus:border-[#1086ad] text-[16px]"
              placeholder="Seu nome"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-white/70">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-white/10 rounded-lg bg-[#0a1628] text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#1086ad]/70 focus:border-[#1086ad] text-[16px]"
              placeholder="seu@email.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-white/70">
              Senha
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full px-3 py-2 border border-white/10 rounded-lg bg-[#0a1628] text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#1086ad]/70 focus:border-[#1086ad] text-[16px]"
              placeholder="Minimo 6 caracteres"
              minLength={6}
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex justify-center py-3 px-4 rounded-2xl text-[16px] font-medium text-white bg-[#1086ad] hover:bg-[#0e7496] disabled:opacity-50 transition-colors"
          >
            {isLoading ? "Criando conta..." : "Criar conta"}
          </button>
        </form>

        <div className="text-center">
          <p className="text-sm text-white/60">
            Ja tem conta?{" "}
            <button
              onClick={() => router.push("/login")}
              className="font-medium text-[#1086ad] hover:text-[#05adca] transition-colors"
            >
              Fazer login
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
