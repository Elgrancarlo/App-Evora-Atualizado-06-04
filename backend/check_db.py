import asyncpg
import asyncio

async def check_table():
    try:
        conn = await asyncpg.connect('postgresql://postgres:lGcZX2ooqrxvoPH4@db.gjxyythtyeuxwcwmekxl.supabase.co:5432/postgres')
        
        # Verificar se a tabela existe
        tables = await conn.fetch("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_profiles';")
        print('Tabelas encontradas:', tables)
        
        if tables:
            # Verificar colunas da tabela
            columns = await conn.fetch("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'user_profiles';")
            print('Colunas da tabela user_profiles:')
            for col in columns:
                print(f'- {col["column_name"]}: {col["data_type"]}')
        else:
            print('Tabela user_profiles não encontrada!')
        
        await conn.close()
    except Exception as e:
        print(f'Erro: {e}')

asyncio.run(check_table())
