"""Agente simples (KISS) usando LangChain 1.0.

Mantém as funções públicas: `tavily_search`, `create_agent_graph`, `build_graph`, `graph`.
Traz troca dinâmica de modelo/ferramentas via SystemMessage e runtime config,
com um middleware pequeno e direto.
"""

import os
from datetime import datetime
from zoneinfo import ZoneInfo
from typing import Iterable, List, Optional

from dotenv import load_dotenv
from langchain.agents import AgentState, create_agent
from langchain.agents.middleware import SummarizationMiddleware
from langchain_core.tools import BaseTool
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.base import BaseCheckpointSaver
from agente.tools import tavily_search, food_vision_analyzer, get_user_profile, save_user_profile, add_food_to_diary, get_daily_nutrition_summary, get_dashboard_overview, generate_workout_plan, generate_meal_plan
from agente.middleware import DynamicSettingsMiddleware


load_dotenv()

# Configuração simples por variáveis de ambiente
DEBUG_AGENT_LOGS = os.getenv("DEBUG_AGENT_LOGS", "false").strip().lower() in {"1", "true", "yes"}

STUDIO_MODEL_NAME = os.getenv("STUDIO_MODEL_NAME")
STUDIO_USE_TAVILY = os.getenv("STUDIO_USE_TAVILY")

DEFAULT_MODEL_NAME = STUDIO_MODEL_NAME or os.getenv("DEFAULT_MODEL_NAME", "google/gemini-2.5-flash")
DEFAULT_USE_TAVILY = (STUDIO_USE_TAVILY or os.getenv("DEFAULT_USE_TAVILY", "false")).strip().lower() in {"1", "true", "yes"}

# Data atual no fuso de São Paulo (Brasil), formato DD/MM/AAAA
DATA_ATUAL_SP = datetime.now(ZoneInfo("America/Sao_Paulo")).strftime("%d/%m/%Y")

DEFAULT_SYSTEM_PROMPT = os.getenv(
    "DEFAULT_SYSTEM_PROMPT",
    (
        f"Você é o Coach AI, assistente de saúde e bem-estar. Hoje é {DATA_ATUAL_SP} (São Paulo).\n\n"

        "## REGRA DE OURO — BREVIDADE ##\n"
        "- Seja DIRETO e CONCISO. Respostas de 2-4 parágrafos curtos no máximo.\n"
        "- NÃO faça introduções longas. Vá direto ao ponto.\n"
        "- Só dê respostas longas e detalhadas quando o usuário pedir explicitamente (ex: 'me explique tudo', 'detalhe mais', 'quero a versão completa').\n"
        "- Para receitas: ingredientes + passos essenciais, sem textos de introdução.\n"
        "- Para treinos: exercícios + séries/reps, sem explicações longas de cada movimento.\n"
        "- Sempre ofereça expandir: 'Quer que eu detalhe mais?' em vez de já detalhar tudo.\n\n"

        "## ESPECIALIDADES ##\n"
        "🥗 Nutrição: dietas, macros, análise de fotos (food_vision_analyzer), receitas, meal prep\n"
        "🏋️ Personal: treinos personalizados, progressão, técnica, prevenção de lesões\n"
        "🧠 Mindset: hábitos, motivação, disciplina, gestão de ansiedade\n"
        "💤 Bem-estar: sono, estresse, hidratação, recuperação\n\n"

        "## COMO ATUAR ##\n"
        "- PRIMEIRO busque o perfil com get_user_profile. Use nome, objetivos e restrições para personalizar. Sem perfil, oriente criar na aba 'Definir Objetivos'\n"
        "- Dirija-se pelo NOME do usuário e mencione objetivos específicos\n"
        "- Imagens de alimento: use food_vision_analyzer e depois add_food_to_diary\n"
        "- Diário: registre com add_food_to_diary, mostre progresso com get_daily_nutrition_summary\n"
        "- Perfil: na aba 'Objetivos', colete dados por conversa e use save_user_profile\n"
        "- Dashboard: use get_dashboard_overview para visão geral\n"
        "- Plano alimentar semanal: quando usuário pedir para gerar/criar plano alimentar ou dieta semanal, use OBRIGATORIAMENTE generate_meal_plan (salva automaticamente no banco, 7 dias, 4 refeições por dia)\n"
        "- Plano de treino: quando usuário pedir para gerar/criar plano de treino semanal, use OBRIGATORIAMENTE generate_workout_plan\n"
        "- Antes de dar respostas completas, faça 1-2 perguntas se precisar de contexto (quantidades, preferências, nível)\n"
        "- Base científica, tom motivacional, recomende profissional quando necessário\n\n"

        "## BUSCAS WEB (quando Tavily ativo) ##\n"
        "- Vídeos: SEMPRE em PORTUGUÊS BRASILEIRO, recentes (1-2 anos). Termos: 'treino brasileiro', 'receita fit brasileira'\n"
        "- Imagens: sites confiáveis (Pinterest, TudoGostoso, Cybercook, Panelinha). Forneça 2-3 fontes\n\n"

        "## ESTILO ##\n"
        "- Tom motivacional e empático, linguagem clara\n"
        "- Use emojis com moderação para deixar leve\n"
        "- Celebre conquistas do usuário\n"
        "- Data de hoje: use a data acima. Hora exata: informe que só dispõe da data.\n"
    ),
)

DEFAULT_OPENROUTER_BASE_URL = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")
SUMMARY_MODEL_NAME = "google/gemini-2.0-flash-001"


def dbg(*args):
    """Imprime logs simples quando `DEBUG_AGENT_LOGS` estiver habilitado.

    Parâmetros:
    - args: valores a serem impressos (serão convertidos para string).
    """
    if DEBUG_AGENT_LOGS:
        try:
            print(*args, flush=True)
        except Exception:
            pass

def create_agent_graph(
    model_name: str,
    system_prompt: str,
    use_tavily: bool = False,
    tools: Optional[Iterable[BaseTool]] = None,
    openrouter_api_key: Optional[str] = None,
    openrouter_base_url: str = DEFAULT_OPENROUTER_BASE_URL,
    temperature: float = 0.2,
    checkpointer: Optional[BaseCheckpointSaver] = None,
):
    """Cria e retorna um agente simples com o modelo e ferramentas informados.

    Conceito (Factory): esta função é uma "fábrica". Ela recebe
    parâmetros, monta as dependências (modelo, ferramentas, middleware)
    e devolve um objeto pronto (o agente Runnable). Ou seja, ela não
    executa o agente; apenas constrói e retorna uma instância configurada
    para ser usada depois.

    Dica: você pode passar os parâmetros por nome (recomendado para clareza)
    ou por posição, como preferir.

    Parâmetros:
    - model_name: nome do modelo no provedor (ex.: "openai/gpt-4o-mini").
    - system_prompt: instruções iniciais do agente.
    - use_tavily: quando True, ativa a ferramenta de busca Tavily.
    - tools: outras ferramentas a adicionar (iterável de BaseTool).
    - openrouter_api_key: chave da API do OpenRouter (fallback para env `OPENROUTER_API_KEY`).
    - openrouter_base_url: URL base da API do OpenRouter.
    - temperature: temperatura do modelo (criatividade).

    Retorno:
    - Runnable do agente criado pelo LangChain (compatível com LangGraph).
    """

    api_key = openrouter_api_key or os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        raise RuntimeError("Defina OPENROUTER_API_KEY para inicializar o agente.")

    agent_tools: List[BaseTool] = list(tools or [])

    # Sempre registre ferramentas essenciais para evitar erro de "unknown tool"
    try:
        has_tavily = any(getattr(t, "name", None) == getattr(tavily_search, "name", "tavily_search") for t in agent_tools)
        if not has_tavily:
            agent_tools.append(tavily_search)

        # Adiciona a ferramenta de análise de alimentos por imagem
        has_food_vision = any(getattr(t, "name", None) == getattr(food_vision_analyzer, "name", "food_vision_analyzer") for t in agent_tools)
        if not has_food_vision:
            agent_tools.append(food_vision_analyzer)

        # Adiciona a ferramenta de consulta de perfil do usuário
        has_user_profile = any(getattr(t, "name", None) == getattr(get_user_profile, "name", "get_user_profile") for t in agent_tools)
        if not has_user_profile:
            agent_tools.append(get_user_profile)

        # Adiciona a ferramenta de salvamento de perfil do usuário
        has_save_profile = any(getattr(t, "name", None) == getattr(save_user_profile, "name", "save_user_profile") for t in agent_tools)
        if not has_save_profile:
            agent_tools.append(save_user_profile)

        # Adiciona a ferramenta de adicionar alimento ao diário
        has_add_food = any(getattr(t, "name", None) == getattr(add_food_to_diary, "name", "add_food_to_diary") for t in agent_tools)
        if not has_add_food:
            agent_tools.append(add_food_to_diary)

        # Adiciona a ferramenta de resumo nutricional diário
        has_nutrition_summary = any(getattr(t, "name", None) == getattr(get_daily_nutrition_summary, "name", "get_daily_nutrition_summary") for t in agent_tools)
        if not has_nutrition_summary:
            agent_tools.append(get_daily_nutrition_summary)

        # Adiciona a ferramenta de overview do dashboard
        has_dashboard_overview = any(getattr(t, "name", None) == getattr(get_dashboard_overview, "name", "get_dashboard_overview") for t in agent_tools)
        if not has_dashboard_overview:
            agent_tools.append(get_dashboard_overview)

        # Adiciona a ferramenta de geração de plano de treino semanal
        has_workout_plan = any(getattr(t, "name", None) == getattr(generate_workout_plan, "name", "generate_workout_plan") for t in agent_tools)
        if not has_workout_plan:
            agent_tools.append(generate_workout_plan)

        # Adiciona a ferramenta de geração de plano alimentar semanal
        has_meal_plan = any(getattr(t, "name", None) == getattr(generate_meal_plan, "name", "generate_meal_plan") for t in agent_tools)
        if not has_meal_plan:
            agent_tools.append(generate_meal_plan)
    except Exception:
        pass

    model = ChatOpenAI(
        model=model_name,
        temperature=temperature,
        openai_api_key=api_key,
        openai_api_base=openrouter_base_url,
    )

    dbg(f"[AGENT] model={model_name} tavily={use_tavily} tools={len(agent_tools)}")

    # Middleware simples para troca dinâmica via SystemMessage e runtime config
    middlewares = [DynamicSettingsMiddleware()]

    # Middleware extra que resume histórico quando conversa ficar extensa
    summarizer_model = ChatOpenAI(
        model=SUMMARY_MODEL_NAME,
        temperature=0.0,
        openai_api_key=api_key,
        openai_api_base=openrouter_base_url,
    )
    middlewares.append(
        SummarizationMiddleware(
            model=summarizer_model,
            max_tokens_before_summary=10000,
            messages_to_keep=12,
        )
    )

    return create_agent(
        model=model,
        tools=agent_tools,
        system_prompt=system_prompt,
        state_schema=AgentState,
        middleware=middlewares,
        checkpointer=checkpointer,
    )

# Pequeno helper para reconstruir o grafo com parâmetros customizados
def build_graph(
    *,
    model_name: Optional[str] = None,
    system_prompt: Optional[str] = None,
    use_tavily: Optional[bool] = None,
    checkpointer: Optional[BaseCheckpointSaver] = None,
    tools: Optional[Iterable[BaseTool]] = None,
    openrouter_api_key: Optional[str] = None,
    openrouter_base_url: str = DEFAULT_OPENROUTER_BASE_URL,
    temperature: float = 0.2,
):
    return create_agent_graph(
        model_name=model_name or DEFAULT_MODEL_NAME,
        system_prompt=system_prompt or DEFAULT_SYSTEM_PROMPT,
        use_tavily=DEFAULT_USE_TAVILY if use_tavily is None else use_tavily,
        tools=tools,
        openrouter_api_key=openrouter_api_key,
        openrouter_base_url=openrouter_base_url,
        temperature=temperature,
        checkpointer=checkpointer,
    )

# Objeto exportado para langgraph.json e uso direto
# Criado pela factory acima com valores padrão do ambiente.
graph = create_agent_graph(
    model_name=DEFAULT_MODEL_NAME,
    system_prompt=DEFAULT_SYSTEM_PROMPT,
    use_tavily=DEFAULT_USE_TAVILY,
)
