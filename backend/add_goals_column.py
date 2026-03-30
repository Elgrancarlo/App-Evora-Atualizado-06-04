import asyncpg
import asyncio

async def add_goals_column():
    try:
        conn = await asyncpg.connect('postgresql://postgres:lGcZX2ooqrxvoPH4@db.gjxyythtyeuxwcwmekxl.supabase.co:5432/postgres')
        
        print("=== ADICIONANDO COLUNA GOALS ===\n")
        
        # Adicionar coluna 'goals'
        try:
            await conn.execute("ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS goals TEXT DEFAULT 'Manter uma vida saudável';")
            print("✓ Coluna 'goals' adicionada com sucesso")
        except Exception as e:
            print(f"Erro ao adicionar coluna 'goals': {e}")
        
        # Verificar se foi adicionada
        columns = await conn.fetch("SELECT column_name FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'goals';")
        if columns:
            print("✓ Coluna 'goals' confirmada na tabela")
        else:
            print("✗ Coluna 'goals' não foi encontrada")
        
        await conn.close()
        
    except Exception as e:
        print(f'Erro: {e}')

asyncio.run(add_goals_column())
