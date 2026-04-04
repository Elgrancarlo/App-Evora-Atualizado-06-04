"""Configuração do banco de dados PostgreSQL para perfis de usuário.

Gerencia criação de tabelas e operações CRUD para perfis de usuário.
Todas as operações são assíncronas usando DATABASE_URL do Supabase.
MULTI-TENANCY: Todas as operações são filtradas por user_id para isolamento de dados.
"""

import asyncpg
import json
import uuid
import os
from datetime import datetime
from typing import Optional, Dict, List

# Pool de conexões global
_connection_pool = None

async def init_pool():
    """Inicializa o pool de conexões PostgreSQL e cria as tabelas."""
    global _connection_pool
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL não configurada")

    _connection_pool = await asyncpg.create_pool(database_url, min_size=2, max_size=10)
    await init_database()

async def close_pool():
    """Fecha o pool de conexões."""
    global _connection_pool
    if _connection_pool:
        await _connection_pool.close()
        _connection_pool = None

async def get_db_pool():
    """Obtém o pool de conexões PostgreSQL."""
    global _connection_pool
    if _connection_pool is None:
        await init_pool()
    return _connection_pool

async def init_database():
    """Inicializa o banco de dados criando as tabelas se não existirem."""
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        # Tabela de usuários para autenticação
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT,
                name TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            )
        """)

        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)
        """)

        # Migração: remove FKs do Supabase Auth e converte tipos incompatíveis
        await conn.execute("""
            ALTER TABLE users DROP CONSTRAINT IF EXISTS users_id_fkey
        """)
        await conn.execute("""
            DO $$
            BEGIN
                -- Remove FK de user_auth se existir
                IF EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'user_auth_user_id_fkey') THEN
                    ALTER TABLE user_auth DROP CONSTRAINT user_auth_user_id_fkey;
                END IF;
                -- Converte users.id de uuid para text se necessário
                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'id' AND data_type = 'uuid') THEN
                    ALTER TABLE users ALTER COLUMN id TYPE TEXT USING id::TEXT;
                END IF;
                -- Desabilita RLS nas tabelas do app
                ALTER TABLE users DISABLE ROW LEVEL SECURITY;
            EXCEPTION WHEN OTHERS THEN
                NULL;
            END $$;
        """)
        # Converte ENUMs para TEXT em user_profiles se necessário
        await conn.execute("""
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'activity_level' AND data_type = 'USER-DEFINED') THEN
                    ALTER TABLE user_profiles ALTER COLUMN activity_level TYPE TEXT USING activity_level::TEXT;
                END IF;
                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'gender' AND data_type = 'USER-DEFINED') THEN
                    ALTER TABLE user_profiles ALTER COLUMN gender TYPE TEXT USING gender::TEXT;
                END IF;
                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'user_id' AND data_type = 'uuid') THEN
                    ALTER TABLE user_profiles DROP CONSTRAINT IF EXISTS user_profiles_user_id_fkey;
                    ALTER TABLE user_profiles ALTER COLUMN user_id TYPE TEXT USING user_id::TEXT;
                END IF;
                ALTER TABLE user_profiles DISABLE ROW LEVEL SECURITY;
            EXCEPTION WHEN OTHERS THEN
                NULL;
            END $$;
        """)
        await conn.execute("""
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'food_entries' AND column_name = 'user_id' AND data_type = 'uuid') THEN
                    ALTER TABLE food_entries ALTER COLUMN user_id TYPE TEXT USING user_id::TEXT;
                END IF;
                ALTER TABLE food_entries DISABLE ROW LEVEL SECURITY;
            EXCEPTION WHEN OTHERS THEN
                NULL;
            END $$;
        """)

        # Migração: adiciona colunas se tabela users já existia sem elas
        await conn.execute("""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'users' AND column_name = 'password_hash'
                ) THEN
                    ALTER TABLE users ADD COLUMN password_hash TEXT;
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'users' AND column_name = 'name'
                ) THEN
                    ALTER TABLE users ADD COLUMN name TEXT;
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'users' AND column_name = 'updated_at'
                ) THEN
                    ALTER TABLE users ADD COLUMN updated_at TIMESTAMPTZ DEFAULT NOW();
                END IF;
            END $$;
        """)

        # Tabela de perfis de usuário (CORRIGIDA com user_id)
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS user_profiles (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                name TEXT,
                age INTEGER,
                weight REAL,
                height REAL,
                sex TEXT,
                activity_level TEXT,
                goals JSONB,
                dietary_restrictions JSONB,
                medical_conditions JSONB,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW(),
                CONSTRAINT fk_user_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )
        """)

        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id)
        """)

        # Migração: adiciona user_id se tabela user_profiles já existia sem ela
        await conn.execute("""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'user_profiles' AND column_name = 'user_id'
                ) THEN
                    ALTER TABLE user_profiles ADD COLUMN user_id TEXT;
                END IF;
            END $$;
        """)

        # Tabela de entradas do diário alimentar
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS food_entries (
                id TEXT PRIMARY KEY,
                user_profile_id TEXT NOT NULL,
                date TEXT,
                meal_type TEXT,
                food_name TEXT,
                calories REAL,
                proteins REAL,
                carbs REAL,
                fats REAL,
                portion_size TEXT,
                description TEXT,
                entry_method TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                CONSTRAINT fk_food_entries_profile FOREIGN KEY (user_profile_id) REFERENCES user_profiles (id) ON DELETE CASCADE
            )
        """)

        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_food_entries_user_profile_id ON food_entries(user_profile_id)
        """)

        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_food_entries_date ON food_entries(user_profile_id, date)
        """)

        # Tabela de medições de progresso
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS progress_measurements (
                id TEXT PRIMARY KEY,
                user_profile_id TEXT NOT NULL,
                date TEXT,
                weight REAL,
                body_fat_percentage REAL,
                muscle_mass REAL,
                waist_circumference REAL,
                chest_circumference REAL,
                hip_circumference REAL,
                notes TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                CONSTRAINT fk_progress_measurements_profile FOREIGN KEY (user_profile_id) REFERENCES user_profiles (id) ON DELETE CASCADE
            )
        """)

        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_progress_measurements_user_profile_id ON progress_measurements(user_profile_id)
        """)

        # Tabela de threads (conversas) - consolidada de server/db.py
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS threads (
                thread_id TEXT PRIMARY KEY,
                user_id TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
        """)

        # Migração: adiciona user_id se tabela já existia sem ela
        await conn.execute("""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'threads' AND column_name = 'user_id'
                ) THEN
                    ALTER TABLE threads ADD COLUMN user_id TEXT;
                END IF;
            END $$;
        """)

        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_threads_user_id ON threads(user_id)
        """)

        # Tabelas para planos de treino semanal (F4)
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS workout_plans (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                CONSTRAINT fk_workout_plans_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_workout_plans_user_id ON workout_plans(user_id)
        """)
        await conn.execute("""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns
                    WHERE table_name = 'workout_plans' AND column_name = 'is_active'
                ) THEN
                    ALTER TABLE workout_plans ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;
                END IF;
            END $$;
        """)
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_workout_plans_user_active ON workout_plans(user_id, is_active)
        """)

        await conn.execute("""
            CREATE TABLE IF NOT EXISTS workout_days (
                id TEXT PRIMARY KEY,
                plan_id TEXT NOT NULL,
                day_of_week TEXT NOT NULL,
                focus TEXT NOT NULL,
                CONSTRAINT fk_workout_days_plan FOREIGN KEY (plan_id) REFERENCES workout_plans(id) ON DELETE CASCADE
            )
        """)
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_workout_days_plan_id ON workout_days(plan_id)
        """)

        await conn.execute("""
            CREATE TABLE IF NOT EXISTS exercises (
                id TEXT PRIMARY KEY,
                day_id TEXT NOT NULL,
                name TEXT NOT NULL,
                sets INTEGER NOT NULL,
                reps TEXT NOT NULL,
                rest_seconds INTEGER NOT NULL,
                video_url TEXT,
                order_index INTEGER NOT NULL DEFAULT 0,
                CONSTRAINT fk_exercises_day FOREIGN KEY (day_id) REFERENCES workout_days(id) ON DELETE CASCADE
            )
        """)
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_exercises_day_id ON exercises(day_id)
        """)
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_exercises_day_order ON exercises(day_id, order_index)
        """)

        # === MEAL PLAN TABLES ===
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS meal_plans (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                CONSTRAINT fk_meal_plans_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_meal_plans_user_id ON meal_plans(user_id)
        """)

        await conn.execute("""
            CREATE TABLE IF NOT EXISTS meal_days (
                id TEXT PRIMARY KEY,
                plan_id TEXT NOT NULL,
                day_of_week TEXT NOT NULL,
                CONSTRAINT fk_meal_days_plan FOREIGN KEY (plan_id) REFERENCES meal_plans(id) ON DELETE CASCADE
            )
        """)

        await conn.execute("""
            CREATE TABLE IF NOT EXISTS meals (
                id TEXT PRIMARY KEY,
                day_id TEXT NOT NULL,
                meal_type TEXT NOT NULL,
                meal_time TEXT,
                order_index INTEGER NOT NULL DEFAULT 0,
                CONSTRAINT fk_meals_day FOREIGN KEY (day_id) REFERENCES meal_days(id) ON DELETE CASCADE
            )
        """)

        await conn.execute("""
            CREATE TABLE IF NOT EXISTS meal_items (
                id TEXT PRIMARY KEY,
                meal_id TEXT NOT NULL,
                food_name TEXT NOT NULL,
                quantity TEXT NOT NULL,
                calories REAL,
                proteins REAL,
                carbs REAL,
                fats REAL,
                substitutions TEXT,
                order_index INTEGER NOT NULL DEFAULT 0,
                CONSTRAINT fk_meal_items_meal FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE CASCADE
            )
        """)


# ============================================================================
# FUNÇÕES DE THREADS (CONVERSAS) - Consolidadas de server/db.py
# ============================================================================

async def insert_thread(thread_id: str, user_id: str) -> None:
    """Insere thread associada a um usuário específico."""
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            """
            INSERT INTO threads (thread_id, user_id)
            VALUES ($1, $2)
            ON CONFLICT (thread_id) DO NOTHING
            """,
            thread_id, user_id,
        )


async def get_thread_created_at(thread_id: str, user_id: str = None) -> Optional[str]:
    """Busca data de criação de thread, opcionalmente verificando ownership."""
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        if user_id:
            row = await conn.fetchrow(
                """
                SELECT to_char(created_at AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
                FROM threads
                WHERE thread_id = $1 AND user_id = $2
                """,
                thread_id, user_id,
            )
        else:
            row = await conn.fetchrow(
                """
                SELECT to_char(created_at AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
                FROM threads
                WHERE thread_id = $1
                """,
                thread_id,
            )
        return row[0] if row else None


async def list_threads(user_id: str, limit: int = 50) -> list:
    """Lista threads de um usuário específico."""
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """
            SELECT thread_id,
                   to_char(created_at AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created
            FROM threads
            WHERE user_id = $1
            ORDER BY created_at DESC
            LIMIT $2
            """,
            user_id, limit,
        )
        return [(r['thread_id'], r['created']) for r in rows]


async def create_profile(profile_data: Dict, user_id: str) -> str:
    """Cria um novo perfil de usuário.

    Args:
        profile_data: Dicionário com dados do perfil
        user_id: ID do usuário que possui o perfil

    Returns:
        ID do perfil criado
    """
    if not user_id:
        raise ValueError("user_id é obrigatório para criar perfil")

    profile_id = str(uuid.uuid4())
    current_time = datetime.now()

    pool = await get_db_pool()
    async with pool.acquire() as conn:
        await conn.execute("""
            INSERT INTO user_profiles (
                id, user_id, name, age, weight, height, sex, activity_level,
                goals, dietary_restrictions, medical_conditions,
                created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        """,
            profile_id,
            user_id,
            profile_data.get('name'),
            profile_data.get('age'),
            profile_data.get('weight'),
            profile_data.get('height'),
            profile_data.get('sex'),
            profile_data.get('activity_level'),
            json.dumps(profile_data.get('goals', [])),
            json.dumps(profile_data.get('dietary_restrictions', [])),
            json.dumps(profile_data.get('medical_conditions', [])),
            current_time,
            current_time
        )

    return profile_id

async def get_profile(profile_id: str, user_id: str = None) -> Optional[Dict]:
    """Busca um perfil pelo ID.

    Args:
        profile_id: ID do perfil
        user_id: ID do usuário (para verificar ownership)

    Returns:
        Dicionário com dados do perfil ou None se não encontrado
    """
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        if user_id:
            # Multi-tenancy: só retorna se o perfil pertence ao usuário
            row = await conn.fetchrow(
                "SELECT * FROM user_profiles WHERE id = $1 AND user_id = $2",
                profile_id, user_id
            )
        else:
            # Fallback para compatibilidade (deve ser removido gradualmente)
            row = await conn.fetchrow("SELECT * FROM user_profiles WHERE id = $1", profile_id)

        if row:
            return {
                'id': row['id'],
                'user_id': row['user_id'],
                'name': row['name'],
                'age': row['age'],
                'weight': row['weight'],
                'height': row['height'],
                'sex': row['sex'],
                'activity_level': row['activity_level'],
                'goals': json.loads(row['goals']) if row['goals'] else [],
                'dietary_restrictions': json.loads(row['dietary_restrictions']) if row['dietary_restrictions'] else [],
                'medical_conditions': json.loads(row['medical_conditions']) if row['medical_conditions'] else [],
                'created_at': str(row['created_at']) if row['created_at'] else None,
                'updated_at': str(row['updated_at']) if row['updated_at'] else None
            }
        return None

async def update_profile(profile_id: str, profile_data: Dict, user_id: str) -> bool:
    """Atualiza um perfil existente.

    Args:
        profile_id: ID do perfil
        profile_data: Dados atualizados
        user_id: ID do usuário (para verificar ownership)

    Returns:
        True se atualizado com sucesso, False se perfil não encontrado ou não pertence ao usuário
    """
    if not user_id:
        raise ValueError("user_id é obrigatório para atualizar perfil")

    current_time = datetime.now()

    pool = await get_db_pool()
    async with pool.acquire() as conn:
        # Multi-tenancy: só atualiza se o perfil pertence ao usuário
        result = await conn.execute("""
            UPDATE user_profiles SET
                name = $3, age = $4, weight = $5, height = $6, sex = $7,
                activity_level = $8, goals = $9, dietary_restrictions = $10,
                medical_conditions = $11, updated_at = $12
            WHERE id = $1 AND user_id = $2
        """,
            profile_id,
            user_id,
            profile_data.get('name'),
            profile_data.get('age'),
            profile_data.get('weight'),
            profile_data.get('height'),
            profile_data.get('sex'),
            profile_data.get('activity_level'),
            json.dumps(profile_data.get('goals', [])),
            json.dumps(profile_data.get('dietary_restrictions', [])),
            json.dumps(profile_data.get('medical_conditions', [])),
            current_time
        )

        return "UPDATE 1" in result

async def list_profiles(user_id: str = None) -> List[Dict]:
    """Lista perfis (filtrados por usuário se fornecido).

    Args:
        user_id: ID do usuário para filtrar (OBRIGATÓRIO para multi-tenancy)

    Returns:
        Lista de perfis com dados resumidos
    """
    if not user_id:
        raise ValueError("user_id é obrigatório para listar perfis")

    pool = await get_db_pool()
    async with pool.acquire() as conn:
        # Multi-tenancy: SEMPRE filtra por user_id
        rows = await conn.fetch("""
            SELECT id, user_id, name, age, created_at
            FROM user_profiles
            WHERE user_id = $1
            ORDER BY created_at DESC
        """, user_id)

        return [
            {
                'id': row['id'],
                'user_id': row['user_id'],
                'name': row['name'],
                'age': row['age'],
                'created_at': str(row['created_at']) if row['created_at'] else None
            }
            for row in rows
        ]

async def delete_profile(profile_id: str, user_id: str) -> bool:
    """Remove um perfil.

    Args:
        profile_id: ID do perfil
        user_id: ID do usuário (para verificar ownership)

    Returns:
        True se removido com sucesso, False se perfil não encontrado ou não pertence ao usuário
    """
    if not user_id:
        raise ValueError("user_id é obrigatório para deletar perfil")

    pool = await get_db_pool()
    async with pool.acquire() as conn:
        # Multi-tenancy: só deleta se o perfil pertence ao usuário
        result = await conn.execute("""
            DELETE FROM user_profiles
            WHERE id = $1 AND user_id = $2
        """, profile_id, user_id)
        return "DELETE 1" in result

# ============================================================================
# FUNÇÕES DE USUÁRIOS (AUTENTICAÇÃO)
# ============================================================================

async def create_user(email: str, password_hash: str, name: str) -> str:
    """Cria um novo usuário no banco.

    Args:
        email: Email único do usuário
        password_hash: Hash da senha
        name: Nome do usuário

    Returns:
        ID do usuário criado
    """
    user_id = str(uuid.uuid4())
    current_time = datetime.now()

    pool = await get_db_pool()
    async with pool.acquire() as conn:
        await conn.execute("""
            INSERT INTO users (id, email, password_hash, name, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6)
        """, user_id, email.lower(), password_hash, name, current_time, current_time)

    return user_id

async def get_user_by_email(email: str) -> Optional[Dict]:
    """Busca usuário por email.

    Args:
        email: Email do usuário

    Returns:
        Dicionário com dados do usuário ou None se não encontrado
    """
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow("""
            SELECT id, email, password_hash, name, created_at
            FROM users
            WHERE email = $1
        """, email.lower())

        if row:
            return {
                'id': str(row['id']),
                'email': row['email'],
                'password_hash': row['password_hash'],
                'name': row['name'],
                'created_at': str(row['created_at']) if row['created_at'] else None
            }
        return None

async def get_user_by_id(user_id: str) -> Optional[Dict]:
    """Busca usuário por ID.

    Args:
        user_id: ID do usuário

    Returns:
        Dicionário com dados do usuário ou None se não encontrado
    """
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow("""
            SELECT id, email, name, created_at
            FROM users
            WHERE id = $1
        """, user_id)

        if row:
            return {
                'id': row['id'],
                'email': row['email'],
                'name': row['name'],
                'created_at': str(row['created_at']) if row['created_at'] else None
            }
        return None

async def email_exists(email: str) -> bool:
    """Verifica se email já existe.

    Args:
        email: Email para verificar

    Returns:
        True se email já existe
    """
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        result = await conn.fetchval("""
            SELECT COUNT(*) FROM users WHERE email = $1
        """, email.lower())
        return result > 0

async def get_user_profile_id(user_id: str) -> Optional[str]:
    """Busca o ID do primeiro perfil do usuário.

    Args:
        user_id: ID do usuário

    Returns:
        ID do perfil do usuário ou None se não houver perfil
    """
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        result = await conn.fetchval("""
            SELECT id FROM user_profiles
            WHERE user_id = $1
            ORDER BY created_at ASC
            LIMIT 1
        """, user_id)
        return result

# ============================================================================
# FUNÇÕES DO DIÁRIO ALIMENTAR
# ============================================================================

async def add_food_entry(entry_data: Dict) -> str:
    """Adiciona uma entrada de alimento no diário.

    Args:
        entry_data: Dicionário com dados da entrada

    Returns:
        ID da entrada criada
    """
    entry_id = str(uuid.uuid4())
    current_time = datetime.now()

    pool = await get_db_pool()
    async with pool.acquire() as conn:
        await conn.execute("""
            INSERT INTO food_entries (
                id, user_profile_id, date, meal_type, food_name,
                calories, proteins, carbs, fats, portion_size,
                description, entry_method, created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        """,
            entry_id,
            entry_data.get('user_profile_id'),
            entry_data.get('date'),
            entry_data.get('meal_type'),
            entry_data.get('food_name'),
            entry_data.get('calories'),
            entry_data.get('proteins'),
            entry_data.get('carbs'),
            entry_data.get('fats'),
            entry_data.get('portion_size'),
            entry_data.get('description'),
            entry_data.get('entry_method'),
            current_time
        )

    return entry_id

async def get_daily_food_entries(user_profile_id: str, date: str) -> List[Dict]:
    """Busca todas as entradas de alimento de um dia específico.

    Args:
        user_profile_id: ID do perfil do usuário
        date: Data no formato YYYY-MM-DD

    Returns:
        Lista de entradas do dia
    """
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("""
            SELECT * FROM food_entries
            WHERE user_profile_id = $1 AND date = $2
            ORDER BY created_at ASC
        """, user_profile_id, date)

        return [
            {
                'id': row['id'],
                'user_profile_id': row['user_profile_id'],
                'date': row['date'],
                'meal_type': row['meal_type'],
                'food_name': row['food_name'],
                'calories': row['calories'],
                'proteins': row['proteins'],
                'carbs': row['carbs'],
                'fats': row['fats'],
                'portion_size': row['portion_size'],
                'description': row['description'],
                'entry_method': row['entry_method'],
                'created_at': str(row['created_at']) if row['created_at'] else None
            }
            for row in rows
        ]

async def get_daily_summary(user_profile_id: str, date: str) -> Dict:
    """Calcula o resumo nutricional do dia.

    Args:
        user_profile_id: ID do perfil do usuário
        date: Data no formato YYYY-MM-DD

    Returns:
        Resumo com totais de calorias e macros
    """
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow("""
            SELECT
                COALESCE(SUM(calories), 0) as total_calories,
                COALESCE(SUM(proteins), 0) as total_proteins,
                COALESCE(SUM(carbs), 0) as total_carbs,
                COALESCE(SUM(fats), 0) as total_fats,
                COUNT(*) as total_entries
            FROM food_entries
            WHERE user_profile_id = $1 AND date = $2
        """, user_profile_id, date)

        return {
            'date': date,
            'total_calories': float(row['total_calories']),
            'total_proteins': float(row['total_proteins']),
            'total_carbs': float(row['total_carbs']),
            'total_fats': float(row['total_fats']),
            'total_entries': int(row['total_entries'])
        }

def calculate_caloric_goal(profile: Dict) -> int:
    """Calcula a meta calórica diária baseada no perfil do usuário.

    Args:
        profile: Dados do perfil do usuário

    Returns:
        Meta calórica em kcal
    """
    # Fórmula de Mifflin-St Jeor para TMB (Taxa Metabólica Basal)
    if profile['sex'] == 'masculino':
        tmb = 88.362 + (13.397 * profile['weight']) + (4.799 * profile['height']) - (5.677 * profile['age'])
    else:
        tmb = 447.593 + (9.247 * profile['weight']) + (3.098 * profile['height']) - (4.330 * profile['age'])

    # Fatores de atividade
    activity_factors = {
        'sedentario': 1.2,
        'leve': 1.375,
        'moderado': 1.55,
        'ativo': 1.725,
        'muito_ativo': 1.9
    }

    activity_factor = activity_factors.get(profile['activity_level'], 1.55)
    tdee = tmb * activity_factor  # TDEE = Total Daily Energy Expenditure

    # Ajuste baseado nos objetivos
    goals = profile.get('goals', [])
    if 'emagrecimento' in [g.lower() for g in goals] or 'emagrecer' in [g.lower() for g in goals]:
        # Déficit de 500 kcal para perder ~0.5kg por semana
        return int(tdee - 500)
    elif 'ganho de peso' in [g.lower() for g in goals] or 'ganhar peso' in [g.lower() for g in goals]:
        # Superávit de 300 kcal para ganhar peso
        return int(tdee + 300)
    elif 'ganho de massa muscular' in [g.lower() for g in goals] or 'ganhar massa' in [g.lower() for g in goals]:
        # Superávit de 200 kcal para ganho de massa magra
        return int(tdee + 200)
    else:
        # Manutenção
        return int(tdee)

async def delete_food_entry(entry_id: str, user_profile_id: str) -> bool:
    """Remove uma entrada de alimento.

    Args:
        entry_id: ID da entrada
        user_profile_id: ID do perfil (para segurança)

    Returns:
        True se removido com sucesso
    """
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        result = await conn.execute("""
            DELETE FROM food_entries
            WHERE id = $1 AND user_profile_id = $2
        """, entry_id, user_profile_id)

        return "DELETE 1" in result


# ============================================================================
# FUNÇÕES DE PLANOS DE TREINO (F4)
# ============================================================================

import uuid as _uuid_module


async def create_workout_plan(user_id: str, plan_data: dict) -> str:
    """Deactivates existing plan and inserts new one. Returns new plan_id."""
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            "UPDATE workout_plans SET is_active = FALSE WHERE user_id = $1",
            user_id
        )
        plan_id = str(_uuid_module.uuid4())
        await conn.execute(
            "INSERT INTO workout_plans (id, user_id, is_active) VALUES ($1, $2, TRUE)",
            plan_id, user_id
        )
        for day in plan_data.get("days", []):
            day_id = str(_uuid_module.uuid4())
            await conn.execute(
                "INSERT INTO workout_days (id, plan_id, day_of_week, focus) VALUES ($1, $2, $3, $4)",
                day_id, plan_id, day["day_of_week"], day["focus"]
            )
            for idx, ex in enumerate(day.get("exercises", [])):
                ex_id = str(_uuid_module.uuid4())
                await conn.execute(
                    "INSERT INTO exercises (id, day_id, name, sets, reps, rest_seconds, video_url, order_index) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
                    ex_id, day_id, ex["name"], ex["sets"], ex["reps"],
                    ex["rest_seconds"], ex.get("video_url"), idx
                )
        return plan_id


async def get_active_workout_plan(user_id: str):
    """Returns active plan with nested days and exercises, or None."""
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        plan = await conn.fetchrow(
            "SELECT id, user_id, created_at, is_active FROM workout_plans WHERE user_id = $1 AND is_active = TRUE LIMIT 1",
            user_id
        )
        if not plan:
            return None
        plan_dict = dict(plan)
        plan_dict["created_at"] = str(plan_dict["created_at"])
        days = await conn.fetch(
            "SELECT id, day_of_week, focus FROM workout_days WHERE plan_id = $1 ORDER BY CASE day_of_week WHEN 'segunda' THEN 1 WHEN 'terca' THEN 2 WHEN 'quarta' THEN 3 WHEN 'quinta' THEN 4 WHEN 'sexta' THEN 5 END",
            plan_dict["id"]
        )
        plan_dict["days"] = []
        for day in days:
            day_dict = dict(day)
            exercises = await conn.fetch(
                "SELECT id, name, sets, reps, rest_seconds, video_url, order_index FROM exercises WHERE day_id = $1 ORDER BY order_index",
                day_dict["id"]
            )
            day_dict["exercises"] = [dict(e) for e in exercises]
            plan_dict["days"].append(day_dict)
        return plan_dict


async def delete_workout_plan(plan_id: str, user_id: str) -> bool:
    """Deletes plan if owned by user. Returns True if deleted."""
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        existing = await conn.fetchrow(
            "SELECT id FROM workout_plans WHERE id = $1 AND user_id = $2",
            plan_id, user_id
        )
        if not existing:
            return False
        await conn.execute("DELETE FROM workout_plans WHERE id = $1", plan_id)
        return True


# ============================================================================
# FUNÇÕES DE PLANO ALIMENTAR
# ============================================================================

async def create_meal_plan(user_id: str, plan_data: dict) -> str:
    """Deactivates existing meal plan and inserts new one. Returns new plan_id."""
    import uuid as _uuid_module
    import json as _json
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        await conn.execute(
            "UPDATE meal_plans SET is_active = FALSE WHERE user_id = $1",
            user_id
        )
        plan_id = str(_uuid_module.uuid4())
        await conn.execute(
            "INSERT INTO meal_plans (id, user_id, is_active) VALUES ($1, $2, TRUE)",
            plan_id, user_id
        )
        for day in plan_data.get("days", []):
            day_id = str(_uuid_module.uuid4())
            await conn.execute(
                "INSERT INTO meal_days (id, plan_id, day_of_week) VALUES ($1, $2, $3)",
                day_id, plan_id, day["day_of_week"]
            )
            for meal_idx, meal in enumerate(day.get("meals", [])):
                meal_id = str(_uuid_module.uuid4())
                await conn.execute(
                    "INSERT INTO meals (id, day_id, meal_type, meal_time, order_index) VALUES ($1, $2, $3, $4, $5)",
                    meal_id, day_id, meal["meal_type"], meal.get("meal_time"), meal_idx
                )
                for item_idx, item in enumerate(meal.get("items", [])):
                    item_id = str(_uuid_module.uuid4())
                    subs = item.get("substitutions", [])
                    subs_str = _json.dumps(subs, ensure_ascii=False) if subs else None
                    await conn.execute(
                        "INSERT INTO meal_items (id, meal_id, food_name, quantity, calories, proteins, carbs, fats, substitutions, order_index) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
                        item_id, meal_id, item["food_name"], item["quantity"],
                        item.get("calories"), item.get("proteins"),
                        item.get("carbs"), item.get("fats"),
                        subs_str, item_idx
                    )
        return plan_id


async def get_active_meal_plan(user_id: str):
    """Returns active meal plan with nested days/meals/items, or None."""
    import json as _json
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        plan = await conn.fetchrow(
            "SELECT id, user_id, created_at, is_active FROM meal_plans WHERE user_id = $1 AND is_active = TRUE LIMIT 1",
            user_id
        )
        if not plan:
            return None
        plan_dict = dict(plan)
        plan_dict["created_at"] = str(plan_dict["created_at"])
        days = await conn.fetch(
            """SELECT id, day_of_week FROM meal_days WHERE plan_id = $1
               ORDER BY CASE day_of_week
                 WHEN 'segunda' THEN 1 WHEN 'terca' THEN 2 WHEN 'quarta' THEN 3
                 WHEN 'quinta' THEN 4 WHEN 'sexta' THEN 5 WHEN 'sabado' THEN 6
                 WHEN 'domingo' THEN 7 ELSE 8 END""",
            plan_dict["id"]
        )
        plan_dict["days"] = []
        for day in days:
            day_dict = dict(day)
            meals = await conn.fetch(
                "SELECT id, meal_type, meal_time, order_index FROM meals WHERE day_id = $1 ORDER BY order_index",
                day_dict["id"]
            )
            day_dict["meals"] = []
            for meal in meals:
                meal_dict = dict(meal)
                items = await conn.fetch(
                    "SELECT id, food_name, quantity, calories, proteins, carbs, fats, substitutions, order_index FROM meal_items WHERE meal_id = $1 ORDER BY order_index",
                    meal_dict["id"]
                )
                meal_dict["items"] = []
                for item in items:
                    item_dict = dict(item)
                    if item_dict.get("substitutions"):
                        try:
                            item_dict["substitutions"] = _json.loads(item_dict["substitutions"])
                        except Exception:
                            item_dict["substitutions"] = []
                    else:
                        item_dict["substitutions"] = []
                    meal_dict["items"].append(item_dict)
                day_dict["meals"].append(meal_dict)
            plan_dict["days"].append(day_dict)
        return plan_dict


async def delete_meal_plan(plan_id: str, user_id: str) -> bool:
    """Deletes meal plan if owned by user. Returns True if deleted."""
    pool = await get_db_pool()
    async with pool.acquire() as conn:
        existing = await conn.fetchrow(
            "SELECT id FROM meal_plans WHERE id = $1 AND user_id = $2",
            plan_id, user_id
        )
        if not existing:
            return False
        await conn.execute("DELETE FROM meal_plans WHERE id = $1", plan_id)
        return True
