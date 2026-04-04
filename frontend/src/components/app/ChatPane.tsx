"use client";

import Link from "next/link";
import Image from "next/image";
import { FormEvent, useMemo, useState, useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useGenesisUI } from "@/state/useGenesisUI";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useAuth } from "@/state/useAuth";
import { Alert } from "@/components/ui/alert";


export function ChatPane() {
  const { isLoading, isSending, currentSessionId, messagesBySession, sendMessage, createSession } = useGenesisUI();
  const { token, isReady: authReady, isLoggingIn, loginError, login } = useAuth();
  const pathname = usePathname();

  const messages = useMemo(
    () => (currentSessionId ? messagesBySession[currentSessionId] ?? [] : []),
    [messagesBySession, currentSessionId],
  );

  const hasActiveSession = Boolean(currentSessionId);
  const sessionLabel = currentSessionId ? currentSessionId.slice(0, 12) : "Selecione uma thread";
  const [draft, setDraft] = useState("");
  const [passkeyInput, setPasskeyInput] = useState("");
  const [localLoginError, setLocalLoginError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [userHasScrolled, setUserHasScrolled] = useState(false);
  const lastMessageCountRef = useRef(0);

  // Contextos específicos por página
  const getPageContext = useCallback(() => {
    const baseContext = "";

    switch (pathname) {
      case "/receitas":
        return baseContext + "\n\nIMPORTANTE: Foque em receitas saudáveis. Seja BREVE: dê ingredientes e modo de preparo direto, sem introduções longas. Pergunte preferências antes de sugerir (tipo de refeição, ingredientes disponíveis, restrições). Adapte calorias/macros ao perfil do usuário.";
      case "/personal-trainer":
        return baseContext + "\n\nIMPORTANTE: Foque em treinos e exercícios. Seja BREVE: liste exercícios com séries/reps de forma direta. Pergunte nível de experiência e equipamentos disponíveis antes de montar treino completo. Ofereça explicar técnica só se o usuário pedir.";
      case "/calculadora":
        return baseContext + "\n\nIMPORTANTE: Calculadora de Alimentos. Seja BREVE e direto nos resultados. Quando receber imagem, use food_vision_analyzer. Quando o usuário descrever alimentos, pergunte quantidades se necessário e registre com add_food_to_diary. Mostre calorias e macros de forma objetiva.";
      case "/objetivos":
        return baseContext + "\n\nIMPORTANTE: Página de Definição de Objetivos. Colete dados do perfil (nome, idade, peso, altura, sexo, atividade, objetivos, restrições) de forma conversacional. Pergunte um dado por vez, não peça tudo de uma vez. Use save_user_profile quando tiver dados suficientes.";
      default:
        return baseContext;
    }
  }, [pathname]);

  // Configuração visual específica por página
  const getPageConfig = useCallback(() => {
    switch (pathname) {
      case "/receitas":
        return {
          title: "Coach de Receitas",
          subtitle: "Especialista em Alimentação Saudável",
          description: "Suas receitas nutritivas e orientações alimentares estão aqui",
          placeholder: "Pergunte sobre receitas, ingredientes ou planejamento alimentar...",
          icon: "🥗",
          welcomeMessage: "Pronto para criar receitas deliciosas e saudáveis?"
        };
      case "/personal-trainer":
        return {
          title: "Personal Trainer",
          subtitle: "Especialista em Condicionamento Físico",
          description: "Seus treinos e orientações de exercício estão aqui",
          placeholder: "Pergunte sobre treinos, exercícios ou condicionamento físico...",
          icon: "🏋️",
          welcomeMessage: "Vamos criar o treino perfeito para seus objetivos?"
        };
      case "/calculadora":
        return {
          title: "Calculadora de Alimentos",
          subtitle: "Análise Nutricional Inteligente",
          description: "Envie fotos dos seus alimentos ou descreva o que comeu para análise nutricional",
          placeholder: "Envie uma foto do seu prato ou descreva o que comeu hoje...",
          icon: "📊",
          welcomeMessage: "Vamos calcular os macronutrientes da sua refeição?"
        };
      case "/objetivos":
        return {
          title: "Definir Objetivos",
          subtitle: "Configure Seu Perfil e Metas",
          description: "Configure seus dados pessoais e objetivos para uma experiência personalizada",
          placeholder: "Preencha seus dados pessoais e objetivos de saúde...",
          icon: "🎯",
          welcomeMessage: "Vamos configurar seu perfil para personalizar suas recomendações?"
        };
      default:
        return {
          title: "Coach AI Saúde & Bem-estar",
          subtitle: "Seu Assistente Completo de Saúde",
          description: "Seu coach pessoal de saúde, nutrição e bem-estar está pronto",
          placeholder: "Pergunte sobre nutrição, treino, receitas ou bem-estar...",
          icon: "🤖",
          welcomeMessage: "Como posso ajudar com sua jornada de saúde hoje?"
        };
    }
  }, [pathname]);

  // Função para converter imagem para base64
  const convertToBase64 = useCallback((file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Remove o prefixo 'data:image/...;base64,' para ter apenas o base64
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
    });
  }, []);

  // Função para lidar com seleção de imagem
  const handleImageSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Verifica se é uma imagem
    if (!file.type.startsWith('image/')) {
      alert('Por favor, selecione apenas arquivos de imagem.');
      return;
    }

    // Verifica o tamanho (máximo 10MB)
    if (file.size > 10 * 1024 * 1024) {
      alert('A imagem deve ter no máximo 10MB.');
      return;
    }

    setSelectedImage(file);

    // Cria preview da imagem
    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  }, []);

  // Função para remover imagem selecionada
  const removeSelectedImage = useCallback(() => {
    setSelectedImage(null);
    setImagePreview(null);
  }, []);

  const handleSubmit = useCallback(async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    const trimmed = draft.trim();

    // Verifica se tem pelo menos texto ou imagem
    if ((!trimmed && !selectedImage) || isLoading || isSending || !token || !hasActiveSession) return;

    // Limpa o draft e imagem imediatamente para feedback visual
    setDraft("");
    const currentImage = selectedImage;
    setSelectedImage(null);
    setImagePreview(null);

    // Reseta o controle de scroll ao enviar mensagem
    setUserHasScrolled(false);

    try {
      let messageContent = trimmed;

      let imageData: { base64: string; mediaType: string } | undefined;

      // Se há imagem, converte para base64
      if (currentImage) {
        const imageBase64 = await convertToBase64(currentImage);
        imageData = {
          base64: imageBase64,
          mediaType: currentImage.type
        };

        // Se não há texto, usa um texto padrão para análise de imagem
        if (!trimmed) {
          messageContent = "Por favor, analise esta imagem de alimento que enviei e forneça as informações nutricionais detalhadas.";
        } else {
          // Se há texto, adiciona contexto sobre a imagem
          messageContent += "\n\nPor favor, analise também a imagem de alimento que enviei junto com esta mensagem.";
        }
      }

      // Envia contexto da página como campo separado (não visível ao usuário) apenas na primeira mensagem
      const isFirstMessage = messages.length === 0;
      const pageCtx = isFirstMessage ? getPageContext() : undefined;

      await sendMessage(messageContent, imageData, pageCtx || undefined);
    } catch (error) {
      // Se houver erro, restaura o draft e a imagem
      setDraft(trimmed);
      setSelectedImage(currentImage);
      if (currentImage) {
        const reader = new FileReader();
        reader.onload = (e) => {
          setImagePreview(e.target?.result as string);
        };
        reader.readAsDataURL(currentImage);
      }
      console.error("Erro ao enviar mensagem:", error);
    }
  }, [draft, selectedImage, hasActiveSession, isLoading, isSending, token, sendMessage, messages.length, getPageContext, convertToBase64]);

  const handleCreateSession = useCallback(() => {
    if (isLoading || isSending) return;
    createSession().catch(console.error);
  }, [createSession, isLoading, isSending]);

  async function handleLoginSubmit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const trimmed = passkeyInput.trim();
    if (!trimmed) {
      setLocalLoginError("Informe a passkey para continuar.");
      return;
    }
    setLocalLoginError(null);
    try {
      await login(trimmed);
      setPasskeyInput("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao autenticar";
      setLocalLoginError(message);
    }
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        handleSubmit();
      }
    }

    const textarea = textareaRef.current;
    if (textarea) {
      textarea.addEventListener("keydown", handleKeyDown);
      return () => textarea.removeEventListener("keydown", handleKeyDown);
    }
  }, [handleSubmit]);

  // Detecta qualquer interação de scroll do usuário
  useEffect(() => {
    const mainElement = mainRef.current;
    if (!mainElement) return;

    function handleUserScroll(event: Event) {
      const target = event.target as HTMLElement;
      if (!target) return;
      
      // Verifica se o usuário está scrollando para cima
      const { scrollTop, scrollHeight, clientHeight } = target;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
      
      // Se não está perto do fim, marca que o usuário scrollou
      if (!isNearBottom) {
        setUserHasScrolled(true);
      }
    }

    // Detecta scroll via roda do mouse, touch, ou barra de rolagem
    mainElement.addEventListener('scroll', handleUserScroll, { passive: true });
    mainElement.addEventListener('wheel', handleUserScroll, { passive: true });
    mainElement.addEventListener('touchmove', handleUserScroll, { passive: true });
    
    return () => {
      mainElement.removeEventListener('scroll', handleUserScroll);
      mainElement.removeEventListener('wheel', handleUserScroll);
      mainElement.removeEventListener('touchmove', handleUserScroll);
    };
  }, []);

  // Auto-scroll quando novas mensagens chegam
  useEffect(() => {
    const hasNewMessages = messages.length > lastMessageCountRef.current;
    lastMessageCountRef.current = messages.length;
    
    // Faz scroll se: não scrollou manualmente OU se há novas mensagens
    if (!userHasScrolled || hasNewMessages) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, userHasScrolled]);

  // Reseta o controle quando troca de sessão
  useEffect(() => {
    setUserHasScrolled(false);
    lastMessageCountRef.current = 0;
  }, [currentSessionId]);

  // Limpa a imagem selecionada ao sair da página calculadora
  useEffect(() => {
    if (pathname !== "/calculadora" && pathname !== "/coach" && (selectedImage || imagePreview)) {
      removeSelectedImage();
    }
  }, [pathname, selectedImage, imagePreview, removeSelectedImage]);

  if (!authReady) {
    return (
      <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#080d18] via-[#0c1324] to-[#05080f] px-4">
        <p className="text-xs uppercase tracking-[0.45em] text-[#7f8baf]">Sincronizando credenciais…</p>
      </div>
    );
  }

  if (!token) {
    const authMessage = localLoginError || loginError;
    const pageConfig = getPageConfig();
    return (
      <div className="relative h-full overflow-hidden bg-gradient-to-br from-[#05080f] via-[#0b1324] to-[#111a2d] px-4 py-10 sm:px-6 lg:px-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(32,51,109,0.22),transparent_55%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_8%,rgba(16,134,173,0.2),transparent_50%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.05),transparent)]" />

        <div className="relative mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
          <div className="flex flex-col items-center gap-4">
            <div className="flex items-center justify-center rounded-3xl bg-black/40 p-4 shadow-[0_20px_60px_rgba(16,134,173,0.35)] ring-1 ring-white/10">
              <Image
                src="/hawk_azul192.png"
                alt="Hawk"
                width={140}
                height={140}
                priority
                className="h-28 w-28 drop-shadow-[0_20px_60px_rgba(16,134,173,0.45)]"
                style={{ objectFit: "contain" }}
              />
            </div>
            <div className="space-y-2">
              <div className="text-3xl mb-2">{pageConfig.icon}</div>
              <h1
                className="text-4xl font-black uppercase leading-tight text-white sm:text-5xl"
                style={{ fontFamily: "var(--font-condensed)" }}
              >
                {pageConfig.title}
              </h1>
              <p className="text-sm text-[#1086ad] font-medium">{pageConfig.subtitle}</p>
            </div>
          </div>

          <section className="w-full max-w-xl text-left">
            <div className="rounded-[32px] border border-white/15 bg-gradient-to-br from-[#090f1c]/95 via-[#101a32]/95 to-[#05080f]/95 p-6 text-[#dfdecf] shadow-[0_40px_100px_rgba(0,0,0,0.75)] ring-1 ring-white/10 sm:p-8">
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-[0.5em] text-[#05adca]/70">Acesso restrito</p>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.35em] text-[#9ba3c0]">
                  <span className="h-2 w-2 rounded-full bg-[#58d38f]" aria-hidden />
                  <span className="transition hover:text-white">
                    Coach AI
                  </span>
                </span>
              </div>
              <h2
                className="mt-3 text-3xl font-bold uppercase text-white sm:text-4xl"
                style={{ fontFamily: "var(--font-condensed)" }}
              >
                Autenticação Requerida
              </h2>
              <p className="mt-3 text-sm text-[#9ba3c0]">
                {pageConfig.description}. Insira sua passkey para começar.
              </p>
              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4 sm:mt-8">
                <label className="block text-[11px] uppercase tracking-[0.3em] text-[#7f8baf]">
                  Código secreto
                </label>
                <input
                  type="password"
                  value={passkeyInput}
                  onChange={(event) => setPasskeyInput(event.target.value)}
                  placeholder="********"
                  className="w-full rounded-2xl border border-white/15 bg-[#050b16] px-4 py-3 text-[16px] text-white placeholder:text-[#5f6785] focus:border-[#1086ad] focus:outline-none focus:ring-1 focus:ring-[#1086ad]"
                />
                {authMessage ? (
                  <Alert variant="error" className="mt-3">
                    <span className="text-sm">{authMessage}</span>
                  </Alert>
                ) : null}
                <Button
                  type="submit"
                  disabled={isLoggingIn || !passkeyInput.trim()}
                  className="w-full justify-center py-4 text-sm"
                >
                  {isLoggingIn ? "Validando..." : `Iniciar ${pageConfig.title}`}
                </Button>
              </form>
              <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-[#9ba3c0]">
                <p className="text-[11px] uppercase tracking-[0.35em] text-[#7f8baf]">Foco desta página</p>
                <p className="mt-2">
                  {pageConfig.welcomeMessage}
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-gradient-to-br from-[#05080f] via-[#0a1426] to-[#080d18]">
      <header className="flex flex-col gap-1 border-b border-white/5 bg-[#090f1c]/85 px-4 py-2 text-[#dfdecf] shadow-[0_20px_60px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:px-6 lg:py-4 lg:h-24 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <div className="space-y-1">
          <div className="hidden lg:block text-[11px] uppercase tracking-[0.4em] text-[#05adca]/75">Painel de Controle</div>
          <div className="text-base font-bold uppercase text-white lg:text-3xl" style={{ fontFamily: "var(--font-condensed)" }}>
            Sessão {sessionLabel}
          </div>
        </div>
        <div className="hidden lg:block text-[11px] uppercase tracking-[0.35em] text-[#7f8baf]">
          {hasActiveSession ? `${messages.length} mensagens registradas` : "Selecione uma thread"}
        </div>
      </header>

      <main
        ref={mainRef}
        className="relative flex flex-1 flex-col gap-5 overflow-y-auto min-h-0 px-4 py-6 text-[#dfdecf] sm:px-6 lg:px-10"
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(32,51,109,0.22),transparent_60%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_0%,rgba(242,101,49,0.12),transparent_55%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.04),transparent)]" />
        <div className="relative flex-1 space-y-4">
          {!hasActiveSession ? (
            <div className="flex h-full items-center justify-center">
              <Card className="w-full max-w-3xl border border-white/15 bg-[rgba(9,14,26,0.92)] text-white shadow-[0_45px_120px_rgba(0,0,0,0.65)]">
                <CardHeader className="text-center">
                  <p className="text-[11px] uppercase tracking-[0.4em] text-[#05adca]/70">Seleção de Thread</p>
                  <h2 className="text-3xl font-bold uppercase" style={{ fontFamily: "var(--font-condensed)" }}>
                    Inicie sua conversa
                  </h2>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={handleCreateSession}
                      disabled={isLoading}
                      className={clsx(
                        "flex h-44 flex-col justify-between rounded-3xl border px-5 py-4 text-left transition-all",
                        "border-[#1086ad]/70 bg-[#1086ad]/12 text-white shadow-[0_30px_70px_rgba(6,12,24,0.65)] disabled:opacity-50",
                      )}
                    >
                      <span className="text-xl font-semibold uppercase" style={{ fontFamily: "var(--font-condensed)" }}>
                        Nova Conversa
                      </span>
                      <span className="text-xs uppercase tracking-[0.35em] text-[#f5c7b4]">Começar agora</span>
                    </button>
                    <Link
                      href="/history"
                      className="flex h-44 flex-col justify-between rounded-3xl border border-white/15 px-5 py-4 text-left text-[#dfdecf] transition hover:border-white/40 hover:bg-white/5"
                    >
                      <span className="text-xl font-semibold uppercase" style={{ fontFamily: "var(--font-condensed)" }}>
                        Pesquisar Thread
                      </span>
                      <span className="text-xs uppercase tracking-[0.35em] text-[#7f8baf]">Localize sessões passadas</span>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : isLoading ? (
            <Card className="border border-white/12 bg-white/5 text-center text-[#9ba3c0]">
              <CardHeader>Carregando sessões</CardHeader>
              <CardContent>Aguarde enquanto conectamos ao LangGraph.</CardContent>
            </Card>
          ) : messages.length === 0 ? (
            <Card className="border border-dashed border-white/15 bg-transparent text-center text-[#7f8baf]">
              <CardContent>Envie uma mensagem para começar com seu {getPageConfig().title}.</CardContent>
            </Card>
          ) : (
            messages.map((message) => {
              const isAssistant = message.role === "assistant";
              const isThinking = message.content === "Pensando...";
              return (
                <article
                  key={message.id}
                  className={clsx(
                    "w-full max-w-full rounded-[28px] border px-5 py-5 text-sm leading-relaxed shadow-[0_25px_70px_rgba(0,0,0,0.55)] transition-all sm:px-6 md:max-w-3xl",
                    isAssistant
                      ? "border-white/10 bg-gradient-to-br from-[#111a2d]/90 to-[#0a0f1d]/90 text-[#f6f7fb]"
                      : "border-[#1086ad]/60 bg-[#1086ad]/12 text-[#ecf6ff] ring-1 ring-[#1086ad]/30 sm:ml-auto",
                  )}
                >
                  <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-[0.35em] text-[#7f8baf]">
                    <span>{message.role === "assistant" ? getPageConfig().title : "Você"}</span>
                    <span className="text-[#5c6383]">{new Date(message.timestamp).toLocaleTimeString()}</span>
                  </div>
                  {isAssistant ? (
                    isThinking ? (
                      <div className="flex items-center gap-2 italic text-[#9ba3c0]">
                        <span className="animate-pulse">Pensando...</span>
                      </div>
                    ) : (
                      <div className="markdown-body">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            a: ({ ...props }) => (
                              <a
                                {...props}
                                className="font-semibold text-[#05adca] underline decoration-[#05adca]/60 underline-offset-4 hover:text-white"
                                target="_blank"
                                rel="noreferrer"
                              />
                            ),
                            code: ({ className, children, ...props }) => {
                              const isInline = !className?.includes('language-');
                              return isInline ? (
                                <code
                                  className={clsx(
                                    "rounded bg-[#1a2236] px-1.5 py-0.5 text-[13px] text-[#f6f7fb]",
                                    className,
                                  )}
                                  {...props}
                                >
                                  {children}
                                </code>
                              ) : (
                                <pre
                                  className="overflow-x-auto rounded-2xl border border-white/10 bg-[#050912] p-4 text-[13px] text-[#dfdecf]"
                                >
                                  <code className={className} {...props}>{children}</code>
                                </pre>
                              );
                            },
                            li: ({ ...props }) => <li className="pl-1" {...props} />,
                          }}
                        >
                          {message.content}
                        </ReactMarkdown>
                      </div>
                    )
                  ) : (
                    <p
                      className="whitespace-pre-wrap break-words text-[15px] text-[#e6f4ff]"
                      style={{ fontFamily: "var(--font-sans)" }}
                    >
                      {message.content}
                    </p>
                  )}
              </article>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {hasActiveSession ? (
        <footer
          className="border-t border-white/5 bg-[#090f1c]/80 px-4 pt-5 backdrop-blur-2xl sm:px-6 lg:px-10"
          style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
        >
          <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
            <div className="flex-1">
              <label className="mb-2 block text-[11px] uppercase tracking-[0.35em] text-[#7f8baf]">
                Sua Pergunta ou Meta
              </label>

              {/* Preview da imagem selecionada - apenas na calculadora */}
              {(pathname === "/calculadora" || pathname === "/coach") && imagePreview && (
                <div className="mb-2 flex items-center gap-3 rounded-xl border border-[#1086ad]/30 bg-[#1086ad]/10 px-3 py-2">
                  <Image
                    src={imagePreview}
                    alt="Preview"
                    width={48}
                    height={48}
                    className="h-12 w-12 rounded-lg border border-white/20 object-cover flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#05adca] font-medium">📸 Imagem selecionada</p>
                    <p className="text-[11px] text-[#9ba3c0] truncate">Pronta para análise nutricional</p>
                  </div>
                  <button
                    type="button"
                    onClick={removeSelectedImage}
                    className="flex-shrink-0 rounded-full bg-red-500/80 text-white h-8 w-8 flex items-center justify-center text-sm font-bold hover:bg-red-600 transition-colors"
                  >
                    ×
                  </button>
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={selectedImage && (pathname === "/calculadora" || pathname === "/coach")
                  ? "Adicione um comentário sobre a imagem (opcional) ou deixe em branco para análise automática..."
                  : (isLoading ? "Carregando..." : getPageConfig().placeholder)
                }
                className="min-h-[56px] max-h-[200px] h-28 w-full resize-none rounded-2xl border border-white/15 bg-gradient-to-br from-[#070b14] to-[#111b33] px-5 py-4 text-[16px] text-white placeholder:text-[#5c6383] shadow-[0_35px_80px_rgba(0,0,0,0.55)] focus:border-[#1086ad] focus:outline-none focus:ring-2 focus:ring-[#1086ad]/70 sm:h-32 lg:h-[110px]"
                disabled={isLoading}
              />

              {/* Botões de ação - apenas na calculadora */}
              {(pathname === "/calculadora" || pathname === "/coach") && (
                <div className="mt-3 flex gap-2">
                  <label className="relative cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageSelect}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <span className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-xs uppercase tracking-[0.35em] text-white hover:border-[#1086ad] hover:bg-[#1086ad]/10 transition-all">
                      📸 Galeria
                    </span>
                  </label>

                  <label className="relative cursor-pointer sm:hidden">
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleImageSelect}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <span className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-xs uppercase tracking-[0.35em] text-white hover:border-[#1086ad] hover:bg-[#1086ad]/10 transition-all">
                      📷 Câmera
                    </span>
                  </label>

                  {selectedImage && (
                    <button
                      type="button"
                      onClick={removeSelectedImage}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-2 text-xs uppercase tracking-[0.35em] text-red-300 hover:border-red-500 hover:bg-red-500/20 transition-all"
                    >
                      🗑️ Remover
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex w-full items-end sm:w-auto sm:pt-[30px]">
              <Button
                type="submit"
                disabled={isLoading || isSending || (!draft.trim() && !(selectedImage && (pathname === "/calculadora" || pathname === "/coach")))}
                className="h-12 w-full px-6 text-[11px] sm:h-[110px] sm:w-auto sm:px-10"
              >
                {selectedImage && (pathname === "/calculadora" || pathname === "/coach") ? "Analisar" : "Enviar"}
              </Button>
            </div>
          </form>
          <div className="mt-3 text-[11px] uppercase tracking-[0.3em] text-[#7f8baf]">
            Sessão atual: <span className="text-white">{sessionLabel}</span>
            {selectedImage && (pathname === "/calculadora" || pathname === "/coach") && <span className="ml-4 text-[#05adca]">📸 Foto selecionada</span>}
          </div>
        </footer>
      ) : null}
    </div>
  );
}
