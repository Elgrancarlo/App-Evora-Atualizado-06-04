"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useGenesisUI } from "@/state/useGenesisUI";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function HistoryList() {
  const router = useRouter();
  const { isLoading, sessions, messagesBySession, selectSession } = useGenesisUI();

  const items = useMemo(
    () =>
      sessions.map((session) => ({
        ...session,
        messageCount: messagesBySession[session.id]?.length ?? 0,
        lastMessage: messagesBySession[session.id]?.slice(-1)[0]?.content ?? "",
      })),
    [sessions, messagesBySession],
  );

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-[#141414] px-4 py-8 text-[#FFFFFF] sm:px-6 lg:px-10 lg:py-12">
      <header className="mb-8 lg:mb-10">
        <div className="text-[11px] uppercase tracking-[0.4em] text-[#E8000D]">Registro de Operações</div>
        <h1
          className="text-3xl font-bold uppercase text-white"
          style={{ fontFamily: "var(--font-heading)" }}
        >
          Threads Recentes
        </h1>
        <p className="mt-2 max-w-xl text-sm text-[#999999]">
          Histórico usando checkpointer Postgres
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isLoading ? (
          <Card className="bg-[#1E1E1E] border border-[#2A2A2A] text-[#999999]">
            <CardHeader>Carregando histórico…</CardHeader>
            <CardContent>Aguarde enquanto carregamos os registros do LangGraph.</CardContent>
          </Card>
        ) : (
          items.map((item) => (
            <Card
              key={item.id}
              className="group cursor-pointer bg-[#1E1E1E] border border-[#2A2A2A] rounded-xl transition-all hover:border-[#E8000D]/30"
              onClick={() => {
                selectSession(item.id)
                  .catch(console.error)
                  .finally(() => router.push("/"));
              }}
            >
              <CardHeader>
                <div
                  className="text-xl font-semibold uppercase text-white"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  {item.title}
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-[#999999]">
                <div className="line-clamp-4 text-white/90">
                  {item.lastMessage || "Sem mensagens ainda."}
                </div>
                <div className="space-y-1 text-[10px] uppercase tracking-[0.35em] text-[#999999]">
                  <div>{item.messageCount} mensagens</div>
                  <div>{new Date(item.createdAt).toLocaleString("pt-BR")}</div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {items.length === 0 && !isLoading ? (
        <div className="mt-12 rounded-2xl border border-dashed border-[#2A2A2A] bg-[#1E1E1E] p-12 text-center text-[#999999]">
          Threads aparecerão aqui conforme você interagir com o agente.
        </div>
      ) : null}
    </div>
  );
}
