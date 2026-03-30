import asyncpg
import asyncio

async def check_sex_column():
    try:
        conn = await asyncpg.connect('postgresql://postgres:lGcZX2ooqrxvoPH4@db.gjxyythtyeuxwcwmekxl.supabase.co:5432/postgres')
        
        print("=== VERIFICANDO COLUNA SEX/GENDER ===\n")
        
        # Verificar colunas relacionadas a sexo/gênero
        columns = await conn.fetch("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name IN ('sex', 'gender');")
        
        print("Colunas de sexo/gênero encontradas:")
        for col in columns:
            print(f"   ✓ {col['column_name']}: {col['data_type']}")
        
        # Verificar se existe algum registro na tabela para testar
        count = await conn.fetchval("SELECT COUNT(*) FROM user_profiles;")
        print(f"\nTotal de registros na tabela: {count}")
        
        if count == 0:
            print("⚠️  Tabela vazia - vamos criar um registro padrão")
            # Criar um registro padrão
            await conn.execute("""
                INSERT INTO user_profiles 
                (id, user_id, name, age, weight, current_weight, height, gender, activity_level, goal, preferences, timezone)
                VALUES 
                ('default', 'default', 'Usuário', 25, 70.0, 70.0, 170.0, 'masculino', 'moderado', 'Manter uma vida saudável', '{}', 'America/Sao_Paulo')
                ON CONFLICT (id) DO NOTHING;
            """)
            print("✓ Registro padrão criado")
        
        # Adicionar coluna 'sex' como alias para 'gender' se não existir
        try:
            await conn.execute("ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS sex TEXT DEFAULT 'masculino';")
            print("✓ Coluna 'sex' adicionada")
        except Exception as e:
            print(f"Erro ao adicionar coluna 'sex': {e}")
        
        await conn.close()
        
    except Exception as e:
        print(f'Erro: {e}')

asyncio.run(check_sex_column())
