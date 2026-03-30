import asyncpg
import asyncio

async def add_name_column():
    try:
        conn = await asyncpg.connect('postgresql://postgres:lGcZX2ooqrxvoPH4@db.gjxyythtyeuxwcwmekxl.supabase.co:5432/postgres')
        
        # Adicionar coluna name se não existir
        await conn.execute("""
            ALTER TABLE user_profiles 
            ADD COLUMN IF NOT EXISTS name VARCHAR(255) DEFAULT 'Usuário';
        """)
        
        print('Coluna "name" adicionada com sucesso!')
        
        # Verificar se foi adicionada
        columns = await conn.fetch("SELECT column_name FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name = 'name';")
        if columns:
            print('✓ Coluna "name" confirmada na tabela')
        else:
            print('✗ Erro: Coluna "name" não foi encontrada')
        
        await conn.close()
    except Exception as e:
        print(f'Erro: {e}')

asyncio.run(add_name_column())
