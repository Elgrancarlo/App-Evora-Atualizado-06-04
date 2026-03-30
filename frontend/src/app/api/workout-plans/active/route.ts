import { NextRequest, NextResponse } from "next/server";
import { langgraphBaseUrl } from "@/lib/config";

function backend(path: string) {
  return `${langgraphBaseUrl}${path}`;
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return NextResponse.json({ error: "Token ausente" }, { status: 401 });
  }

  const res = await fetch(backend("/api/workout-plans/active"), {
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await res.text();
    return NextResponse.json(
      { error: detail || "Erro ao carregar plano de treino" },
      { status: res.status }
    );
  }

  const data = await res.json();
  return NextResponse.json(data);
}
