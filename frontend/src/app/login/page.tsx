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
    <div className="min-h-screen bg-[#141414] flex items-center justify-center p-4">
      <div className="w-full max-w-sm sm:max-w-md">

        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <h1
            className="text-3xl font-black uppercase text-white tracking-tight"
            style={{ fontFamily: "var(--font-heading, sans-serif)" }}
          >
            Coach AI
          </h1>
          <p className="text-[#999999] text-sm mt-1">Sua jornada de saúde começa aqui</p>
        </div>

        {/* Card */}
        <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-2xl p-8 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-white">Entre na sua conta</h2>
            <p className="text-[#999999] text-sm mt-1">Acesse o Coach AI</p>
          </div>

          {loginError && (
            <div className="bg-[#E8000D]/10 border border-[#E8000D]/30 text-red-300 px-4 py-3 rounded-xl text-sm">
              {loginError}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleEmailLogin}>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#999999] mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-3 bg-[#1C1C1C] border border-[#2A2A2A] rounded-xl text-white placeholder-[#999999] focus:outline-none focus:border-[#E8000D] transition-colors text-[16px]"
                placeholder="Sua senha"
              />
            </div>
            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 px-4 rounded-xl bg-[#E8000D] text-white font-semibold hover:bg-[#c40009] disabled:opacity-50 transition-colors text-[16px]"
            >
              {isLoggingIn ? "Entrando..." : "Entrar"}
            </button>
          </form>

          <div className="text-center pt-2 border-t border-[#2A2A2A]">
            <p className="text-sm text-[#999999]">
              Não tem uma conta?{" "}
              <button
                onClick={() => router.push("/register")}
                className="font-semibold text-[#E8000D] hover:text-white transition-colors"
              >
                Cadastre-se
              </button>
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
