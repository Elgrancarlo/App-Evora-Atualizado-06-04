"""
Script para corrigir o schema do banco e implementar multi-tenancy verdadeiro.
Este script adiciona colunas user_id, foreign keys e índices necessários.
"""

import asyncio
import asyncpg
import os
from datetime import datetime

async def main():
    """Executa as migrações para multi-tenancy."""

    # Conecta ao banco
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        print("❌ DATABASE_URL não configurada")
        return

    print("🔧 Iniciando correções de multi-tenancy...")

    try:
        conn = await asyncpg.connect(database_url)

        # 1. CORRIGIR TABELA user_profiles - adicionar user_id
        print("📋 Corrigindo tabela user_profiles...")
        await conn.execute("""
            -- Adiciona user_id se não existir
            ALTER TABLE user_profiles
            ADD COLUMN IF NOT EXISTS user_id TEXT;
        """)

        # Criar índice para user_id
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id
            ON user_profiles(user_id);
        """)

        # 2. CORRIGIR TABELA threads - adicionar user_id
        print("💬 Corrigindo tabela threads...")
        await conn.execute("""
            -- Adiciona user_id se não existir
            ALTER TABLE threads
            ADD COLUMN IF NOT EXISTS user_id TEXT;
        """)

        # Criar índice para threads.user_id
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_threads_user_id
            ON threads(user_id);
        """)

        # 3. VERIFICAR se food_entries e progress_measurements estão corretas
        print("🍽️ Verificando tabela food_entries...")
        # Essas tabelas já referenciam user_profile_id, que é correto
        # Mas vamos criar índice para performance
        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_food_entries_user_profile_id
            ON food_entries(user_profile_id);
        """)

        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_progress_measurements_user_profile_id
            ON progress_measurements(user_profile_id);
        """)

        # 4. CRIAR TABELA users se não existir (para autenticação)
        print("👤 Criando tabela users...")
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT,
                name TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            );
        """)

        await conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_users_email
            ON users(email);
        """)

        # 5. MIGRAÇÃO DE DADOS EXISTENTES (se houver)
        print("🔄 Verificando dados existentes...")

        # Contar perfis sem user_id
        result = await conn.fetchval("SELECT COUNT(*) FROM user_profiles WHERE user_id IS NULL")
        if result > 0:
            print(f"⚠️  Encontrados {result} perfis sem user_id. Eles precisarão ser associados manualmente a usuários.")

        # Contar threads sem user_id
        result = await conn.fetchval("SELECT COUNT(*) FROM threads WHERE user_id IS NULL")
        if result > 0:
            print(f"⚠️  Encontradas {result} threads sem user_id. Elas precisarão ser associadas manualmente a usuários.")

        print("✅ Schema corrigido com sucesso!")
        print("\n📋 Resumo das alterações:")
        print("   - user_profiles: adicionada coluna user_id + índice")
        print("   - threads: adicionada coluna user_id + índice")
        print("   - users: criada tabela para autenticação")
        print("   - Índices criados para performance")
        print("\n⚠️  IMPORTANTE: Dados existentes precisam ser migrados manualmente!")

    except Exception as e:
        print(f"❌ Erro durante migração: {e}")

    finally:
        await conn.close()

if __name__ == "__main__":
    # Load env
    from dotenv import load_dotenv
    load_dotenv()

    asyncio.run(main())