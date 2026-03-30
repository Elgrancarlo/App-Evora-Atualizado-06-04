import asyncpg
import asyncio
import os
import sys

# Adicionar o diretório do projeto ao path
sys.path.insert(0, '/var/www/fastapp/app/backend')

async def map_database():
    try:
        conn = await asyncpg.connect('postgresql://postgres:lGcZX2ooqrxvoPH4@db.gjxyythtyeuxwcwmekxl.supabase.co:5432/postgres')
        
        print("=== MAPEAMENTO DO BANCO DE DADOS ===\n")
        
        # 1. Verificar todas as tabelas existentes
        print("1. TABELAS EXISTENTES:")
        tables = await conn.fetch("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';")
        existing_tables = [table['table_name'] for table in tables]
        for table in existing_tables:
            print(f"   ✓ {table}")
        
        # 2. Verificar colunas da tabela user_profiles
        print("\n2. COLUNAS DA TABELA 'user_profiles':")
        if 'user_profiles' in existing_tables:
            columns = await conn.fetch("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'user_profiles' ORDER BY ordinal_position;")
            existing_columns = {}
            for col in columns:
                existing_columns[col['column_name']] = col['data_type']
                print(f"   ✓ {col['column_name']}: {col['data_type']}")
        else:
            print("   ✗ Tabela 'user_profiles' não existe!")
            existing_columns = {}
        
        # 3. Definir o que o backend precisa (baseado nos erros que vimos)
        print("\n3. COLUNAS NECESSÁRIAS PARA O BACKEND:")
        required_columns = {
            'id': 'text',
            'user_id': 'text',
            'name': 'varchar(255)',
            'age': 'integer',
            'weight': 'real',
            'current_weight': 'real', 
            'height': 'real',
            'gender': 'text',
            'activity_level': 'text',
            'goal': 'text',
            'preferences': 'jsonb',
            'timezone': 'text',
            'created_at': 'timestamp with time zone',
            'updated_at': 'timestamp with time zone'
        }
        
        for col_name, col_type in required_columns.items():
            if col_name in existing_columns:
                print(f"   ✓ {col_name}: {col_type} (EXISTE)")
            else:
                print(f"   ✗ {col_name}: {col_type} (FALTANDO)")
        
        # 4. Mostrar colunas extras (que existem mas não são necessárias)
        print("\n4. COLUNAS EXTRAS (existem mas não são necessárias):")
        for col_name in existing_columns:
            if col_name not in required_columns:
                print(f"   ? {col_name}: {existing_columns[col_name]} (EXTRA)")
        
        await conn.close()
        
    except Exception as e:
        print(f'Erro: {e}')

asyncio.run(map_database())
