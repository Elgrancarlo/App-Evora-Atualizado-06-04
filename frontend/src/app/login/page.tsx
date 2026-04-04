"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/state/useAuth";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { loginWithEmail, isLoggingIn, loginError } = useAuth();
  const router = useRouter();

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await loginWithEmail(email, password);
      router.push("/");
    } catch (error) {
      console.error("Erro no login:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#05080f] via-[#0b1324] to-[#111a2d] flex items-center justify-center p-4">
      <div className="w-full max-w-sm mx-4 sm:max-w-md sm:mx-auto space-y-8 bg-[#0f1f38] rounded-2xl border border-white/10 shadow-[0_25px_80px_rgba(0,0,0,0.6)] p-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-white">
            Entre na sua conta
          </h2>
          <p className="mt-2 text-center text-sm text-white/60">
            Acesse o Coach AI
          </p>
        </div>

        {loginError && (
          <div className="bg-red-500/10 border border-red-500/40 text-red-300 px-4 py-3 rounded-xl">
            {loginError}
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleEmailLogin}>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-white/70">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 block w-full px-3 py-2 border border-white/10 rounded-lg bg-[#0a1628] text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#1086ad]/70 focus:border-[#1086ad] text-[16px]"
              placeholder="Digite seu email"
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-white/70">
              Senha
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="mt-1 block w-full px-3 py-2 border border-white/10 rounded-lg bg-[#0a1628] text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-[#1086ad]/70 focus:border-[#1086ad] text-[16px]"
              placeholder="Digite sua senha"
            />
          </div>
          <button
            type="submit"
            disabled={isLoggingIn}
            className="w-full flex justify-center py-3 px-4 rounded-2xl text-[16px] font-medium text-white bg-[#1086ad] hover:bg-[#0e7496] disabled:opacity-50 transition-colors"
          >
            {isLoggingIn ? "Entrando..." : "Entrar"}
          </button>
        </form>

        <div className="text-center">
          <p className="text-sm text-white/60">
            Não tem uma conta?{" "}
            <button
              onClick={() => router.push("/register")}
              className="font-medium text-[#1086ad] hover:text-[#05adca] transition-colors"
            >
              Cadastre-se
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
