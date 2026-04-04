"""Ferramentas simples usadas pelo agente.

Contém a ferramenta `tavily_search` para buscas na web, `food_vision_analyzer` para análise de alimentos por imagem
e `get_user_profile` para consulta de dados personalizados do usuário.
"""

import base64
import json
import os
from datetime import datetime, date
from typing import Optional

from dotenv import load_dotenv
from langchain.tools import tool
from langchain_core.runnables import RunnableConfig
from langchain_tavily import TavilySearch
import openai

# Import das funções do database no topo do arquivo
from database import (
    get_profile, list_profiles, create_profile, update_profile,
    add_food_entry, get_daily_summary, calculate_caloric_goal
)


def _get_user_id(config: RunnableConfig) -> str:
    """Extrai user_id do RunnableConfig injetado pelo servidor.

    Todas as tools que precisam de contexto de usuário devem receber
    config: RunnableConfig e usar esta função para obter o user_id.
    """
    user_id = config.get("configurable", {}).get("user_id")
    if not user_id:
        raise ValueError(
            "user_id não encontrado no config. "
            "O usuário precisa estar autenticado para usar esta ferramenta."
        )
    return user_id


load_dotenv()

# Cached async OpenAI client for food vision (avoids creating per-call)
_openai_client: Optional[openai.AsyncOpenAI] = None


def _get_openai_client() -> openai.AsyncOpenAI:
    """Returns a cached AsyncOpenAI client configured for OpenRouter."""
    global _openai_client
    if _openai_client is None:
        api_key = os.getenv("OPENROUTER_API_KEY")
        if not api_key:
            raise RuntimeError("OPENROUTER_API_KEY não configurada")
        _openai_client = openai.AsyncOpenAI(
            api_key=api_key,
            base_url="https://openrouter.ai/api/v1"
        )
    return _openai_client


@tool
async def tavily_search(
    query: str,
    max_results: int = 5,
    include_raw_content: bool = False,
) -> str:
    """Busca conteúdo na Internet com Tavily.

    Parâmetros:
    - query: texto da pesquisa.
    - max_results: quantidade máxima de resultados retornados.
    - include_raw_content: quando True, inclui conteúdo bruto das páginas.

    Retorno:
    - string JSON com os resultados (ou string simples em fallback).
    """
    api_key = os.getenv("TAVILY_API_KEY")
    if not api_key:
        raise RuntimeError("Defina TAVILY_API_KEY para usar tavily_search.")

    client = TavilySearch(
        api_key=api_key,
        max_results=max_results,
        topic="general",
        include_raw_content=include_raw_content,
    )
    result = await client.ainvoke(input=query)
    try:
        return json.dumps(result)
    except Exception:
        return str(result)


@tool
async def food_vision_analyzer(
    image_base64: str = "",
    additional_info: str = "",
    config: RunnableConfig = None,
) -> str:
    """Analisa uma foto de alimentos e fornece estimativa detalhada dos macronutrientes.

    Use esta ferramenta quando o usuário enviar uma imagem de comida ou mencionar que quer analiizar uma foto.

    A ferramenta identifica:
    - Tipo de alimento
    - Quantidade estimada
    - Macronutrientes (proteínas, carboidratos, gorduras)
    - Calorias totais
    - Sugestões nutricionais

    Parâmetros:
    - image_base64: Imagem codificada em base64 (opcional — recuperada automaticamente do contexto da requisição)
    - additional_info: Informações adicionais sobre a refeição (opcional)

    Retorno:
    - Análise nutricional completa em formato texto
    """
    try:
        # Se o LLM não passou image_base64 diretamente (caso típico), tenta recuperar
        # do config.configurable.image_data.base64 injetado pelo servidor na requisição.
        if (not image_base64 or len(image_base64) < 100) and config is not None:
            cfg_image = (config.get("configurable", {}) or {}).get("image_data", {}) or {}
            fallback = cfg_image.get("base64", "")
            if fallback and len(fallback) >= 100:
                image_base64 = fallback
                print(f"[DEBUG] image_base64 recuperado do config.configurable ({len(image_base64)} bytes)")

        # Debug: Log informações sobre a imagem recebida
        print(f"[DEBUG] Recebendo análise de imagem:")
        print(f"[DEBUG] - Base64 length: {len(image_base64) if image_base64 else 0}")
        print(f"[DEBUG] - Base64 prefix: {image_base64[:50] if image_base64 else 'None'}...")
        print(f"[DEBUG] - Additional info: {additional_info}")
        print(f"[DEBUG] - Timestamp: {datetime.now()}")

        if not image_base64 or len(image_base64) < 100:
            return "❌ Erro: Dados de imagem inválidos ou não encontrados para análise."

        # Use cached async OpenAI client (eliminates per-call client creation)
        client = _get_openai_client()

        # Prompt especializado para análise nutricional
        system_prompt = """
        Você é um nutricionista especialista em análise visual de alimentos. Analise a imagem fornecida e forneça uma estimativa detalhada dos macronutrientes.

        FORMATO DE RESPOSTA:

        ## 🥗 ALIMENTOS IDENTIFICADOS
        [Liste cada alimento visível na imagem]

        ## ⚖️ ESTIMATIVA DE QUANTIDADE
        [Estime as porções de cada alimento]

        ## 📊 ANÁLISE NUTRICIONAL
        **Por porção estimada:**
        - 🔥 **Calorias**: [valor] kcal
        - 🥩 **Proteínas**: [valor]g
        - 🍞 **Carboidratos**: [valor]g
        - 🥑 **Gorduras**: [valor]g
        - 🧂 **Fibras**: [valor]g (se relevante)

        ## 💡 OBSERVAÇÕES NUTRICIONAIS
        - Avaliação geral da refeição
        - Sugestões de melhoria
        - Alertas importantes (se houver)

        ## 🎯 DICAS DO COACH
        [Dicas personalizadas baseadas no alimento analisado]

        IMPORTANTE: Seja preciso mas indique que são estimativas visuais. Se a qualidade da imagem for ruim, mencione isso.
        """

        user_prompt = f"""
        Analise esta imagem de alimento e forneça a estimativa nutricional completa.

        {f"Informações adicionais fornecidas: {additional_info}" if additional_info else ""}

        Seja detalhado e educativo na análise, como um verdadeiro coach nutricional.
        """

        # Strip data URI prefix if already present (prevents double-prefix)
        if image_base64.startswith("data:"):
            image_base64 = image_base64.split(",", 1)[-1]

        # Chama a API de visão (async, non-blocking)
        response = await client.chat.completions.create(
            model="openai/gpt-4o",  # Modelo com suporte a visão
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": user_prompt},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/jpeg;base64,{image_base64}",
                                "detail": "auto"
                            }
                        }
                    ]
                }
            ],
            max_tokens=1000,
            temperature=0.1  # Baixa temperatura para análise mais precisa
        )

        analysis_result = response.choices[0].message.content

        return f"""
📸 **ANÁLISE NUTRICIONAL POR IMAGEM**

{analysis_result}

---
*Análise realizada por IA baseada em estimativa visual. Para cálculos precisos, consulte tabelas nutricionais específicas ou um nutricionista.*
"""

    except Exception as e:
        return f"""
❌ **Erro na análise da imagem**

Não foi possível analisar a imagem neste momento.

**Erro**: {str(e)}

**Alternativas**:
- Descreva o alimento por texto que posso ajudar com estimativa de macros
- Verifique se a imagem está clara e bem iluminada
- Tente novamente em alguns momentos
"""


@tool
async def get_user_profile(config: RunnableConfig) -> str:
    """Consulta dados do perfil do usuário para personalização das recomendações.

    Use esta ferramenta sempre que precisar personalizar recomendações baseadas nos
    dados, objetivos e restrições do usuário. Isso inclui sugestões de receitas,
    treinos, metas nutricionais e orientações de saúde.

    Não requer parâmetros - o usuário é identificado automaticamente pela sessão.

    Retorno:
    - Dados estruturados do perfil do usuário ou mensagem informativa se não há perfil
    """
    try:
        user_id = _get_user_id(config)
        print(f"[DEBUG] Consultando perfil do usuário: {user_id}")

        profiles = await list_profiles(user_id)

        if not profiles:
            return """
❌ **Nenhum perfil encontrado**

Para ter recomendações personalizadas, é necessário configurar seu perfil primeiro.

**Como configurar:**
- Acesse a aba "Definir Objetivos"
- Preencha seus dados pessoais (idade, peso, altura, etc.)
- Defina seus objetivos (emagrecimento, ganho de massa, etc.)
- Informe restrições alimentares e condições médicas

Após configurar seu perfil, todas as recomendações serão personalizadas para você!
"""

        # Pega o perfil mais recente (último criado)
        latest_profile_id = profiles[0]['id']
        profile = await get_profile(latest_profile_id, user_id)

        if not profile:
            return "❌ Erro ao carregar dados do perfil."

        # Calcula IMC para contexto adicional
        height_m = profile['height'] / 100
        imc = profile['weight'] / (height_m ** 2)

        # Classifica IMC
        if imc < 18.5:
            imc_class = "Abaixo do peso"
        elif imc < 25:
            imc_class = "Peso normal"
        elif imc < 30:
            imc_class = "Sobrepeso"
        else:
            imc_class = "Obesidade"

        # Formata dados para o agente usar
        profile_summary = f"""
📊 **PERFIL DO USUÁRIO - {profile['name'].upper()}**

👤 **DADOS PESSOAIS**
- Idade: {profile['age']} anos
- Peso: {profile['weight']} kg
- Altura: {profile['height']} cm
- Sexo: {profile['sex']}
- IMC: {imc:.1f} ({imc_class})

🏃 **ATIVIDADE FÍSICA**
- Nível: {profile['activity_level']}

🎯 **OBJETIVOS PRINCIPAIS**
{', '.join(profile['goals']) if profile['goals'] else 'Não definidos'}

🚫 **RESTRIÇÕES ALIMENTARES**
{', '.join(profile['dietary_restrictions']) if profile['dietary_restrictions'] else 'Nenhuma'}

🏥 **CONDIÇÕES MÉDICAS**
{', '.join(profile['medical_conditions']) if profile['medical_conditions'] else 'Nenhuma informada'}

💡 **ORIENTAÇÕES DE USO:**
Use esses dados para personalizar TODAS as suas recomendações:
- Receitas adequadas às restrições
- Treinos compatíveis com o nível de atividade
- Metas calóricas alinhadas aos objetivos
- Sugestões considerando condições médicas
- Abordagem adaptada ao perfil e objetivos

⚠️ **IMPORTANTE:** Sempre considere essas informações ao fazer recomendações!
"""

        print(f"[DEBUG] Perfil carregado com sucesso para {profile['name']}")
        return profile_summary

    except Exception as e:
        print(f"[DEBUG] Erro ao consultar perfil: {e}")
        return f"""
⚠️ **Erro ao carregar perfil**

Não foi possível acessar os dados do seu perfil no momento.

**Erro técnico**: {str(e)}

**Para resolver**:
- Verifique se já configurou seu perfil na aba "Definir Objetivos"
- Tente novamente em alguns momentos
- Se o problema persistir, reconfigure seu perfil

Enquanto isso, posso ajudar com orientações gerais de saúde e bem-estar.
"""


@tool
async def save_user_profile(
    name: str,
    age: int,
    weight: float,
    height: float,
    sex: str,
    activity_level: str,
    goals: str = "",
    dietary_restrictions: str = "",
    medical_conditions: str = "",
    config: RunnableConfig = None,
) -> str:
    """Salva ou atualiza o perfil do usuário com os dados coletados durante a conversa.

    Use esta ferramenta quando o usuário fornecer informações pessoais para criar/atualizar seu perfil.
    É especialmente útil na aba 'Definir Objetivos' para capturar dados através do chat.

    Parâmetros:
    - name: Nome completo do usuário
    - age: Idade em anos (entre 1 e 120)
    - weight: Peso em kg (entre 1 e 500)
    - height: Altura em cm (entre 1 e 300)
    - sex: Sexo (masculino, feminino, outro)
    - activity_level: Nível de atividade (sedentario, leve, moderado, ativo, muito_ativo)
    - goals: Objetivos separados por vírgula (ex: "emagrecimento, ganho de massa")
    - dietary_restrictions: Restrições alimentares separadas por vírgula (ex: "vegetariano, sem glúten")
    - medical_conditions: Condições médicas separadas por vírgula (ex: "diabetes, hipertensão")

    Retorno:
    - Mensagem de confirmação do salvamento
    """
    try:
        user_id = _get_user_id(config)

        # Debug: Log dos dados recebidos
        print(f"[DEBUG] Salvando perfil do usuário {user_id}:")
        print(f"[DEBUG] - Nome: {name}")
        print(f"[DEBUG] - Idade: {age}")
        print(f"[DEBUG] - Peso: {weight}kg")
        print(f"[DEBUG] - Altura: {height}cm")
        print(f"[DEBUG] - Sexo: {sex}")
        print(f"[DEBUG] - Nível de atividade: {activity_level}")
        print(f"[DEBUG] - Objetivos: {goals}")

        # Converte strings separadas por vírgula em listas
        goals_list = [g.strip() for g in goals.split(",") if g.strip()] if goals else []
        restrictions_list = [r.strip() for r in dietary_restrictions.split(",") if r.strip()] if dietary_restrictions else []
        conditions_list = [c.strip() for c in medical_conditions.split(",") if c.strip()] if medical_conditions else []

        # Valida os dados de entrada
        if not name.strip():
            return "❌ Erro: Nome é obrigatório."

        if not (1 <= age <= 120):
            return "❌ Erro: Idade deve estar entre 1 e 120 anos."

        if not (1 <= weight <= 500):
            return "❌ Erro: Peso deve estar entre 1 e 500 kg."

        if not (1 <= height <= 300):
            return "❌ Erro: Altura deve estar entre 1 e 300 cm."

        # Valida o sexo
        if sex.lower() not in ["masculino", "feminino", "outro"]:
            return "❌ Erro: Sexo deve ser 'masculino', 'feminino' ou 'outro'."

        # Valida o nível de atividade
        valid_activity_levels = ["sedentario", "leve", "moderado", "ativo", "muito_ativo"]
        if activity_level.lower() not in valid_activity_levels:
            return f"❌ Erro: Nível de atividade deve ser um dos seguintes: {', '.join(valid_activity_levels)}."

        # Dados do perfil formatados
        profile_data = {
            "name": name.strip(),
            "age": int(age),
            "weight": float(weight),
            "height": float(height),
            "sex": sex.lower(),
            "activity_level": activity_level.lower(),
            "goals": goals_list,
            "dietary_restrictions": restrictions_list,
            "medical_conditions": conditions_list
        }

        # Verifica se já existe um perfil
        existing_profiles = await list_profiles(user_id)

        if existing_profiles:
            # Atualiza o perfil existente (pega o mais recente)
            profile_id = existing_profiles[0]['id']
            success = await update_profile(profile_id, profile_data, user_id)

            if success:
                # Calcula IMC para mostrar no resultado
                height_m = float(height) / 100
                imc = float(weight) / (height_m ** 2)

                return f"""✅ **PERFIL ATUALIZADO COM SUCESSO!**

📋 **Dados salvos para {name}:**
- Idade: {age} anos
- Peso: {weight}kg | Altura: {height}cm
- IMC: {imc:.1f}
- Sexo: {sex}
- Atividade: {activity_level}
- Objetivos: {', '.join(goals_list) if goals_list else 'Não definidos'}
- Restrições: {', '.join(restrictions_list) if restrictions_list else 'Nenhuma'}
- Condições médicas: {', '.join(conditions_list) if conditions_list else 'Nenhuma'}

🎯 **Seu perfil está configurado!** Agora todas as recomendações serão personalizadas para seus objetivos e necessidades específicas.

💡 **Próximos passos:**
- Peça recomendações de receitas personalizadas
- Solicite um plano de treinos adequado ao seu perfil
- Receba orientações nutricionais específicas para seus objetivos"""

            else:
                return "❌ Erro ao atualizar o perfil. Tente novamente."
        else:
            # Cria um novo perfil
            profile_id = await create_profile(profile_data, user_id)

            if profile_id:
                # Calcula IMC para mostrar no resultado
                height_m = float(height) / 100
                imc = float(weight) / (height_m ** 2)

                return f"""🎉 **PERFIL CRIADO COM SUCESSO!**

📋 **Seu perfil foi salvo, {name}:**
- Idade: {age} anos
- Peso: {weight}kg | Altura: {height}cm
- IMC: {imc:.1f}
- Sexo: {sex}
- Atividade: {activity_level}
- Objetivos: {', '.join(goals_list) if goals_list else 'Não definidos'}
- Restrições: {', '.join(restrictions_list) if restrictions_list else 'Nenhuma'}
- Condições médicas: {', '.join(conditions_list) if conditions_list else 'Nenhuma'}

🚀 **Perfeito! Agora sou seu coach pessoal!** Todas as recomendações serão personalizadas especificamente para você.

💡 **Vamos começar:**
- Quer receitas adequadas aos seus objetivos?
- Precisa de um plano de treinos personalizado?
- Tem alguma dúvida sobre nutrição específica?"""

            else:
                return "❌ Erro ao criar o perfil. Tente novamente."

    except ValueError as e:
        return f"❌ Erro nos dados fornecidos: {str(e)}. Verifique se idade, peso e altura são números válidos."
    except Exception as e:
        print(f"[DEBUG] Erro ao salvar perfil: {e}")
        return f"❌ Erro técnico ao salvar o perfil: {str(e)}. Tente novamente ou verifique os dados informados."


@tool
async def add_food_to_diary(
    food_name: str,
    calories: float,
    meal_type: str = "lanche",
    proteins: float = 0,
    carbs: float = 0,
    fats: float = 0,
    portion_size: str = "",
    description: str = "",
    entry_method: str = "text",
    config: RunnableConfig = None,
) -> str:
    """Adiciona uma entrada de alimento no diário nutricional do usuário.

    Use esta ferramenta quando o usuário relatar o que comeu ou após análise de foto de alimento.
    Útil na aba 'Calculadora/Nutrição' para registrar o consumo diário.

    IMPORTANTE: Quando o usuário relatar múltiplos alimentos da MESMA refeição, some as calorias
    e macros de todos os alimentos e faça UMA ÚNICA chamada desta função. Não chame múltiplas
    vezes para a mesma refeição - isso causa lentidão desnecessária.

    Parâmetros:
    - food_name: Nome completo da refeição (ex: "Pão francês + ovo + queijo", "Arroz + feijão + frango")
    - calories: Soma total de calorias de todos os alimentos da refeição
    - meal_type: Tipo de refeição (cafe_da_manha, almoco, lanche, jantar, lanche_noturno)
    - proteins: Soma das proteínas em gramas (opcional)
    - carbs: Soma dos carboidratos em gramas (opcional)
    - fats: Soma das gorduras em gramas (opcional)
    - portion_size: Descrição das porções (ex: "1 pão + 1 ovo + 1 fatia")
    - description: Descrição detalhada de cada item da refeição
    - entry_method: Método de entrada ("text" ou "photo")

    Retorno:
    - Confirmação do registro e resumo nutricional atualizado
    """
    try:
        from datetime import datetime, date

        user_id = _get_user_id(config)

        # Debug: Log dos dados recebidos
        print(f"[DEBUG] Adicionando alimento ao diário (user={user_id}):")
        print(f"[DEBUG] - Alimento: {food_name}")
        print(f"[DEBUG] - Calorias: {calories}")
        print(f"[DEBUG] - Refeição: {meal_type}")
        print(f"[DEBUG] - Método: {entry_method}")

        # Validações básicas
        if not food_name.strip():
            return "❌ Erro: Nome do alimento é obrigatório."

        if calories <= 0:
            return "❌ Erro: Calorias devem ser um valor positivo."

        valid_meal_types = ["cafe_da_manha", "almoco", "lanche", "jantar", "lanche_noturno"]
        if meal_type not in valid_meal_types:
            return f"❌ Erro: Tipo de refeição deve ser um dos seguintes: {', '.join(valid_meal_types)}."

        # Busca perfil do usuário
        profiles = await list_profiles(user_id)
        if not profiles:
            return "❌ Erro: Nenhum perfil encontrado. Configure seu perfil na aba 'Definir Objetivos' primeiro."

        user_profile_id = profiles[0]['id']
        current_date = datetime.now().date()

        # Dados da entrada
        entry_data = {
            "user_profile_id": user_profile_id,
            # "date": current_date.isoformat() if isinstance(current_date, datetime.date) else current_date,
            "date": current_date.isoformat(),
            "meal_type": meal_type,
            "food_name": food_name.strip(),
            "calories": float(calories),
            "proteins": float(proteins),
            "carbs": float(carbs),
            "fats": float(fats),
            "portion_size": portion_size.strip(),
            "description": description.strip(),
            "entry_method": entry_method
        }

        # Salva no banco
        entry_id = await add_food_entry(entry_data)

        # Resposta simples e rápida (dashboard atualiza automaticamente)
        meal_emoji = {
            "cafe_da_manha": "🍳",
            "almoco": "🍽️",
            "lanche": "🍎",
            "jantar": "🌙",
            "lanche_noturno": "🌟"
        }

        return f"""✅ **ALIMENTO ADICIONADO AO DIÁRIO!**

{meal_emoji.get(meal_type, "🍽️")} **{food_name}** - {calories} kcal
📊 **Macros:** {proteins}g proteína | {carbs}g carbo | {fats}g gordura
{f"📏 **Porção:** {portion_size}" if portion_size else ""}

💡 Confira o resumo completo no dashboard!"""

    except ValueError as e:
        return f"❌ Erro nos valores fornecidos: {str(e)}. Verifique se calorias e macros são números válidos."
    except Exception as e:
        print(f"[DEBUG] Erro ao adicionar alimento: {e}")
        return f"❌ Erro técnico ao adicionar alimento: {str(e)}. Tente novamente."


@tool
async def get_daily_nutrition_summary(config: RunnableConfig) -> str:
    """Busca o resumo nutricional do dia atual do usuário.

    Use esta ferramenta para mostrar o progresso calórico e nutricional diário.
    Inclui meta calórica, consumo atual, calorias restantes e comentário motivacional.

    Não requer parâmetros - o usuário é identificado automaticamente pela sessão.

    Retorno:
    - Resumo completo do dia com progresso e recomendações
    """
    try:
        user_id = _get_user_id(config)
        print(f"[DEBUG] Buscando resumo nutricional do dia para usuário: {user_id}")

        # Busca perfil do usuário autenticado
        profiles = await list_profiles(user_id)
        if not profiles:
            return "❌ Nenhum perfil encontrado. Configure seu perfil na aba 'Definir Objetivos' primeiro."

        user_profile_id = profiles[0]['id']
        profile = await get_profile(user_profile_id, user_id)
        if not profile:
            return "❌ Erro ao carregar perfil."

        target_date = datetime.now().date().isoformat()

        # Calcula meta calórica e busca resumo do dia
        caloric_goal = calculate_caloric_goal(profile)
        summary = await get_daily_summary(user_profile_id, target_date)

        # Calcula valores derivados
        remaining_calories = caloric_goal - summary['total_calories']
        progress_percentage = min((summary['total_calories'] / caloric_goal) * 100, 100) if caloric_goal > 0 else 0

        # Calcula porcentagem de macros
        total_macros = summary['total_proteins'] + summary['total_carbs'] + summary['total_fats']

        if total_macros > 0:
            protein_pct = (summary['total_proteins'] / total_macros) * 100
            carbs_pct = (summary['total_carbs'] / total_macros) * 100
            fats_pct = (summary['total_fats'] / total_macros) * 100
            macro_info = f"""
🥩 **Proteínas:** {summary['total_proteins']:.1f}g ({protein_pct:.1f}%)
🍞 **Carboidratos:** {summary['total_carbs']:.1f}g ({carbs_pct:.1f}%)
🥑 **Gorduras:** {summary['total_fats']:.1f}g ({fats_pct:.1f}%)"""
        else:
            macro_info = "\n📝 **Nenhum alimento registrado ainda hoje.**"

        progress_bar = "🟢" * int(progress_percentage / 10) + "⚪" * (10 - int(progress_percentage / 10))

        # Gera comentário motivacional
        if progress_percentage < 30:
            ai_comment = "🌅 Você ainda tem bastante margem para suas refeições hoje. Comece com um café da manhã nutritivo!"
        elif progress_percentage < 60:
            ai_comment = "👍 Ótimo progresso! Você está no caminho certo para atingir sua meta diária."
        elif progress_percentage < 85:
            ai_comment = "🎯 Excelente! Você está quase atingindo sua meta. Mantenha o foco!"
        elif progress_percentage <= 100:
            ai_comment = "🔥 Fantástico! Você está muito próximo ou atingiu sua meta diária!"
        else:
            ai_comment = "⚠️ Cuidado! Você passou da sua meta. Tente refeições mais leves no restante do dia."

        return f"""📊 **RESUMO NUTRICIONAL - {target_date}**

🎯 **META CALÓRICA:** {caloric_goal} kcal
✅ **CONSUMIDO:** {summary['total_calories']:.0f} kcal
📊 **RESTANTE:** {remaining_calories:.0f} kcal

📈 **PROGRESSO:** {progress_percentage:.1f}%
{progress_bar}
{macro_info}

📝 **REFEIÇÕES REGISTRADAS:** {summary['total_entries']}

🤖 **COMENTÁRIO DO COACH:**
{ai_comment}

💡 **Dica:** Continue registrando todos os alimentos para manter o controle nutricional preciso!"""

    except Exception as e:
        print(f"[DEBUG] Erro ao buscar resumo nutricional: {e}")
        return f"""❌ **Erro ao buscar resumo nutricional**

**Para resolver**:
- Verifique se configurou seu perfil na aba 'Definir Objetivos'
- Tente novamente em alguns momentos
- Se o problema persistir, reinicie a aplicação

Enquanto isso, posso ajudar com orientações gerais de nutrição."""


@tool
async def get_dashboard_overview(config: RunnableConfig) -> str:
    """Busca visão geral completa do dashboard do usuário.

    Use esta ferramenta para mostrar o status geral da jornada do usuário,
    incluindo progresso nutricional, insights personalizados e dicas.
    Ideal para dar boas-vindas e mostrar o panorama do dia.

    Não requer parâmetros - o usuário é identificado automaticamente pela sessão.

    Retorno:
    - Resumo personalizado com dados do perfil, progresso nutricional e motivação
    """
    try:
        user_id = _get_user_id(config)
        print(f"[DEBUG] Buscando overview do dashboard para usuário: {user_id}")

        current_date = datetime.now().date().isoformat()

        # Busca perfil do usuário autenticado
        profiles = await list_profiles(user_id)

        if not profiles:
            return f"""👋 **Bem-vindo ao Coach AI!**

🎯 **Configure seu perfil primeiro** na aba "Definir Objetivos" para começar sua jornada personalizada de saúde e bem-estar.

💡 **Com seu perfil completo, você terá:**
- Meta calórica personalizada para seus objetivos
- Recomendações de receitas adequadas ao seu perfil
- Planos de treino adaptados ao seu nível
- Acompanhamento nutricional inteligente

📊 **Configure seu perfil na aba 'Definir Objetivos' para começar sua jornada personalizada!**

🔧 **Um perfil completo permite recomendações precisas de nutrição e treinos.**"""

        user_profile_id = profiles[0]['id']
        profile = await get_profile(user_profile_id, user_id)
        if not profile:
            return "❌ Erro ao carregar perfil."

        # Calcula meta calórica e busca resumo nutricional do dia
        caloric_goal = calculate_caloric_goal(profile)
        nutrition_summary = await get_daily_summary(user_profile_id, current_date)

        # Calcula valores derivados
        calories_consumed = nutrition_summary['total_calories']
        calories_remaining = caloric_goal - calories_consumed
        progress_percentage = min((calories_consumed / caloric_goal) * 100, 150) if caloric_goal > 0 else 0
        entries_today = nutrition_summary['total_entries']
        diary_updated_today = entries_today > 0

        # Determina status do progresso
        if progress_percentage < 30:
            progress_status = "behind"
        elif progress_percentage < 85:
            progress_status = "on_track"
        elif progress_percentage <= 110:
            progress_status = "ahead"
        else:
            progress_status = "exceeded"

        progress_emoji = {
            "behind": "🔻",
            "on_track": "🎯",
            "ahead": "🟢",
            "exceeded": "⚠️"
        }.get(progress_status, "📊")

        # Barra visual de progresso
        filled_bars = int(progress_percentage / 10)
        progress_bar = "🟢" * min(filled_bars, 10) + "⚪" * max(0, 10 - filled_bars)
        if progress_percentage > 100:
            excess_bars = int((progress_percentage - 100) / 10)
            progress_bar = "🟢" * 10 + "🔴" * min(excess_bars, 3)

        # Status das refeições
        meal_status = "✅ Diário atualizado" if diary_updated_today else "📝 Nenhuma refeição registrada"

        # Formatar objetivos
        goals_text = ", ".join(profile.get('goals', [])) if profile.get('goals') else "Não definidos"

        # Gera motivação personalizada
        name = profile.get('name', 'Usuário')
        if progress_percentage < 30:
            ai_motivation = f"Bom dia, {name}! 🌅 Você tem {calories_remaining:.0f} kcal para distribuir hoje."
        elif progress_percentage < 85:
            ai_motivation = f"Excelente, {name}! 🎯 Você está no caminho certo com {progress_percentage:.0f}% da sua meta."
        elif progress_percentage <= 110:
            ai_motivation = f"Fantástico, {name}! 🔥 Meta atingida com {progress_percentage:.0f}%!"
        else:
            ai_motivation = f"Atenção {name}! ⚠️ Você passou {progress_percentage-100:.0f}% da meta."

        # Gera dica rápida
        if entries_today == 0:
            quick_tip = "🍳 Registre sua primeira refeição do dia para começar o acompanhamento!"
        elif progress_status == "behind":
            quick_tip = "🥗 Inclua vegetais nas próximas refeições para aumentar saciedade."
        elif progress_status == "exceeded":
            quick_tip = "🧘‍♀️ Pratique mindful eating: coma devagar e preste atenção aos sinais de saciedade."
        else:
            quick_tip = "💧 Mantenha-se bem hidratado ao longo do dia!"

        return f"""👋 **Olá {name}!** - {current_date}

🎯 **SEUS OBJETIVOS:** {goals_text}
📊 **{profile['age']} anos | {profile['weight']}kg**

## 📈 PROGRESSO NUTRICIONAL DE HOJE

{progress_emoji} **META CALÓRICA:** {caloric_goal} kcal
✅ **CONSUMIDO:** {calories_consumed:.0f} kcal
📊 **RESTANTE:** {calories_remaining:.0f} kcal

**PROGRESSO:** {progress_percentage:.1f}%
{progress_bar}

## 🥗 MACRONUTRIENTES

🥩 **Proteínas:** {nutrition_summary['total_proteins']:.1f}g
🍞 **Carboidratos:** {nutrition_summary['total_carbs']:.1f}g
🥑 **Gorduras:** {nutrition_summary['total_fats']:.1f}g

📝 **STATUS:** {meal_status} ({entries_today} registros)

## 🤖 SEU COACH PESSOAL

💬 **{ai_motivation}**

💡 **DICA DO DIA:** {quick_tip}

## 🚀 AÇÕES RÁPIDAS

- 📸 **Analisar foto de alimento** na aba Nutrição
- 🥗 **Ver receitas personalizadas** na aba Receitas
- 🏋️ **Treino do dia** na aba Personal Trainer
- ⚙️ **Atualizar objetivos** na aba Definir Objetivos

Continue sua jornada de saúde! Estou aqui para te ajudar em cada passo. 💪"""

    except Exception as e:
        print(f"[DEBUG] Erro ao buscar dashboard: {e}")
        return f"""❌ **Erro ao carregar dashboard**

**Para resolver**:
- Verifique se configurou seu perfil na aba 'Definir Objetivos'
- Tente novamente em alguns momentos
- Se o problema persistir, reinicie a aplicação

Enquanto isso, posso ajudar com orientações gerais de saúde e bem-estar."""


@tool
async def generate_workout_plan(config: RunnableConfig) -> str:
    """
    Gera um plano de treino semanal personalizado (segunda a sexta) usando IA e salva no banco.

    Use esta ferramenta quando o usuário pedir para criar ou gerar um plano de treino.
    Não requer parâmetros — o perfil do usuário é obtido automaticamente.

    Returns:
        Confirmação com resumo do plano gerado.
    """
    import httpx
    from datetime import datetime as _dt

    user_id = _get_user_id(config)
    if not user_id:
        return "Erro: usuário não identificado. Faça login novamente."

    print(f"[DEBUG] generate_workout_plan chamado para user_id: {user_id}")

    try:
        from database import list_profiles, create_workout_plan

        # 1. Fetch profile
        profiles = await list_profiles(user_id)
        if not profiles:
            return "Configure seu perfil na aba 'Objetivos' antes de gerar um plano de treino."

        profile = profiles[0]
        print(f"[DEBUG] perfil encontrado: {profile.get('name')}, objetivos: {profile.get('goals')}")

        # 2. Generate workout via LLM
        print("[DEBUG] chamando LLM para gerar plano...")
        api_key = os.getenv("OPENROUTER_API_KEY")
        goals = profile.get("goals") or []
        if isinstance(goals, str):
            goals = [goals]

        # Fix 2: unique timestamp seed to prevent LLM-level caching and encourage variety
        unique_seed = _dt.now().strftime("%Y-%m-%d %H:%M:%S")

        # Fix 1: abstract schema placeholders — no real exercise names in the example
        json_schema_example = (
            '{"days": ['
            '{"day_of_week": "DIA_DA_SEMANA", "focus": "GRUPO_MUSCULAR_PRINCIPAL", '
            '"exercises": ['
            '{"name": "NOME_DO_EXERCICIO", "sets": 4, "reps": "FAIXA_DE_REPS", "rest_seconds": 60}'
            ']}'
            ']}'
        )

        prompt = (
            "Você é um personal trainer especialista. "
            "Crie um plano de treino semanal personalizado (segunda a sexta) para este usuário:\n\n"
            f"Nome: {profile.get('name', 'Usuário')}\n"
            f"Objetivo: {', '.join(goals) if goals else 'saúde geral'}\n"
            f"Nível de atividade: {profile.get('activity_level', 'moderado')}\n"
            f"Peso: {profile.get('weight', '?')}kg | "
            f"Altura: {profile.get('height', '?')}cm | "
            f"Sexo: {profile.get('sex', '?')}\n\n"
            # Fix 2: timestamp seed
            f"Timestamp único para variedade: {unique_seed}\n\n"
            # Fix 2: explicit variety instructions
            "IMPORTANTE: Gere exercícios DIFERENTES a cada treino. "
            "Seja criativo e varie os movimentos, equipamentos e ângulos de trabalho muscular.\n"
            "NÃO repita os mesmos exercícios de treinos anteriores. "
            "Explore variações, equipamentos alternativos e padrões de movimento distintos.\n\n"
            "Retorne APENAS um JSON válido com este formato (sem markdown, sem texto extra):\n"
            # Fix 1: schema with placeholders only — no populated exercise names
            + json_schema_example + "\n\n"
            "Regras: exatamente 5 dias (segunda,terca,quarta,quinta,sexta), "
            "5 exercícios por dia, nomes em português, adaptado ao objetivo do usuário. "
            "Retorne APENAS o JSON."
        )

        plan_data_raw = None
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                # Fix 3: temperature raised to 1.0 for maximum exercise variety
                json={
                    "model": "google/gemini-2.5-flash",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 1.0,
                }
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"].strip()
            if "```" in content:
                parts = content.split("```")
                content = parts[1] if len(parts) > 1 else parts[0]
                if content.startswith("json"):
                    content = content[4:]
            plan_data_raw = json.loads(content.strip())

        print(f"[DEBUG] LLM gerou plano com {len(plan_data_raw.get('days', []))} dias")

        # 3. Search YouTube videos for each exercise via Tavily
        days_final = []
        tavily_key = os.getenv("TAVILY_API_KEY")
        for day in plan_data_raw.get("days", []):
            exercises = []
            for idx, ex in enumerate(day.get("exercises", [])):
                video_url = None
                ex_name = ex.get("name", "")
                try:
                    if tavily_key:
                        tavily_client = TavilySearch(api_key=tavily_key, max_results=5, topic="general")
                        raw = await tavily_client.ainvoke(input=f"{ex_name} exercício como fazer tutorial youtube")
                        items = raw.get("results", []) if isinstance(raw, dict) else []
                        for r in items:
                            url = r.get("url", "") if isinstance(r, dict) else ""
                            if "youtube.com/watch" in url:
                                video_url = url
                                print(f"[DEBUG] video: {ex_name} -> {url}")
                                break
                except Exception as ve:
                    print(f"[DEBUG] video search error for {ex_name}: {ve}")

                exercises.append({
                    "name": ex_name,
                    "sets": ex.get("sets", 4),
                    "reps": str(ex.get("reps", "10-12")),
                    "rest_seconds": ex.get("rest_seconds", 60),
                    "video_url": video_url,
                    "order_index": idx,
                })
            days_final.append({
                "day_of_week": day["day_of_week"],
                "focus": day["focus"],
                "exercises": exercises,
            })

        # 4. Save to database
        plan_id = await create_workout_plan(user_id, {"days": days_final})
        print(f"[DEBUG] generate_workout_plan: plano salvo com id={plan_id}")

        day_labels = {
            "segunda": "Segunda",
            "terca": "Terça",
            "quarta": "Quarta",
            "quinta": "Quinta",
            "sexta": "Sexta",
        }
        summary = "\n".join(
            f"- {day_labels.get(d['day_of_week'], d['day_of_week'])}: {d['focus']} ({len(d['exercises'])} exercícios)"
            for d in days_final
        )

        videos_found = sum(1 for d in days_final for e in d["exercises"] if e.get("video_url"))
        total_exercises = sum(len(d["exercises"]) for d in days_final)

        return (
            "✅ Plano de treino semanal criado com sucesso!\n\n"
            + summary
            + f"\n\n🎥 Vídeos encontrados: {videos_found}/{total_exercises} exercícios"
            + "\n\nAcesse a aba **Personal Trainer** para ver seu plano completo."
        )

    except Exception as e:
        print(f"[ERROR] generate_workout_plan falhou: {e}")
        import traceback
        traceback.print_exc()
        return f"Erro ao gerar plano de treino: {str(e)}"


@tool
async def generate_meal_plan(config: RunnableConfig) -> str:
    """
    Gera um plano alimentar semanal personalizado (segunda a domingo) usando IA e salva no banco.

    Use esta ferramenta quando o usuario pedir para criar ou gerar um plano alimentar/dieta.
    Nao requer parametros - o perfil do usuario e obtido automaticamente.

    Returns:
        Confirmacao com resumo do plano gerado.
    """
    import httpx
    from datetime import datetime as _dt

    user_id = _get_user_id(config)
    if not user_id:
        return "Erro: usuario nao identificado. Faca login novamente."

    print(f"[DEBUG] generate_meal_plan chamado para user_id: {user_id}")

    try:
        from database import list_profiles, create_meal_plan

        profiles = await list_profiles(user_id)
        if not profiles:
            return "Configure seu perfil na aba 'Objetivos' antes de gerar um plano alimentar."

        profile = profiles[0]
        goals = profile.get("goals") or []
        if isinstance(goals, str):
            goals = [goals]

        restrictions = profile.get("dietary_restrictions") or []
        if isinstance(restrictions, str):
            restrictions = [restrictions]

        unique_seed = _dt.now().strftime("%Y-%m-%d %H:%M:%S")
        api_key = os.getenv("OPENROUTER_API_KEY")

        prompt = (
            "Voce e um nutricionista especialista. "
            "Crie um plano alimentar semanal personalizado (segunda a domingo) para este usuario:\n\n"
            f"Nome: {profile.get('name', 'Usuario')}\n"
            f"Objetivo: {', '.join(goals) if goals else 'saude geral'}\n"
            f"Nivel de atividade: {profile.get('activity_level', 'moderado')}\n"
            f"Peso: {profile.get('weight', '?')}kg | "
            f"Altura: {profile.get('height', '?')}cm | "
            f"Sexo: {profile.get('sex', '?')}\n"
            f"Restricoes alimentares: {', '.join(restrictions) if restrictions else 'nenhuma'}\n\n"
            f"Timestamp unico: {unique_seed}\n\n"
            "Retorne APENAS um JSON valido com este formato exato (sem markdown, sem texto extra):\n"
            '{"days": ['
            '{"day_of_week": "segunda", "meals": ['
            '{"meal_type": "cafe_da_manha", "meal_time": "08:00", "order_index": 0, "items": ['
            '{"food_name": "NOME_ALIMENTO", "quantity": "QUANTIDADE", "calories": 100, "proteins": 10, "carbs": 15, "fats": 3, "substitutions": ["OPCAO_1", "OPCAO_2"]}'
            ']},'
            '{"meal_type": "almoco", "meal_time": "12:30", "order_index": 1, "items": [...]},'
            '{"meal_type": "lanche_tarde", "meal_time": "16:00", "order_index": 2, "items": [...]},'
            '{"meal_type": "jantar", "meal_time": "19:30", "order_index": 3, "items": [...]}'
            ']},'
            '...mais 6 dias...'
            ']}\n\n'
            "Regras:\n"
            "- Exatamente 7 dias (segunda, terca, quarta, quinta, sexta, sabado, domingo)\n"
            "- 4 refeicoes por dia: cafe_da_manha, almoco, lanche_tarde, jantar\n"
            "- 2-4 itens por refeicao com quantidade em gramas/unidades\n"
            "- Inclua calorias e macros estimados por item\n"
            "- Inclua 1-2 substituicoes por item quando relevante\n"
            "- Adapte as restricoes e objetivos do usuario\n"
            "- Varie os alimentos ao longo da semana\n"
            "- Retorne APENAS o JSON valido."
        )

        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": "google/gemini-2.5-flash",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.7,
                }
            )
            response.raise_for_status()
            content_raw = response.json()["choices"][0]["message"]["content"].strip()
            if "```" in content_raw:
                parts = content_raw.split("```")
                content_raw = parts[1] if len(parts) > 1 else parts[0]
                if content_raw.startswith("json"):
                    content_raw = content_raw[4:]
            plan_data_raw = json.loads(content_raw.strip())

        print(f"[DEBUG] LLM gerou plano alimentar com {len(plan_data_raw.get('days', []))} dias")

        plan_id = await create_meal_plan(user_id, plan_data_raw)
        print(f"[DEBUG] generate_meal_plan: plano salvo com id={plan_id}")

        total_days = len(plan_data_raw.get("days", []))

        return (
            f"Plano alimentar semanal criado com sucesso! ({total_days} dias)\n\n"
            "Acesse a aba **Dieta** para ver seu plano completo com todas as refeicoes."
        )

    except Exception as e:
        print(f"[ERROR] generate_meal_plan falhou: {e}")
        import traceback
        traceback.print_exc()
        return f"Erro ao gerar plano alimentar: {str(e)}"
