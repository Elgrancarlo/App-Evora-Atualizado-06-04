import asyncpg
import asyncio

async def add_missing_columns():
    try:
        conn = await asyncpg.connect('postgresql://postgres:lGcZX2ooqrxvoPH4@db.gjxyythtyeuxwcwmekxl.supabase.co:5432/postgres')
        
        print("=== ADICIONANDO COLUNAS FALTANTES ===\n")
        
        # Adicionar apenas as colunas que estão faltando
        missing_columns = [
            ("weight", "REAL DEFAULT 70.0"),
            ("goal", "TEXT DEFAULT 'Manter uma vida saudável'"),
            ("preferences", "JSONB DEFAULT '{}'")
        ]
        
        for col_name, col_definition in missing_columns:
            try:
                await conn.execute(f"ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS {col_name} {col_definition};")
                print(f"✓ Adicionada coluna: {col_name} ({col_definition})")
            except Exception as e:
                print(f"✗ Erro ao adicionar {col_name}: {e}")
        
        print("\n=== VERIFICAÇÃO FINAL ===")
        # Verificar se todas foram adicionadas
        columns = await conn.fetch("SELECT column_name FROM information_schema.columns WHERE table_name = 'user_profiles' AND column_name IN ('weight', 'goal', 'preferences');")
        added_columns = [col['column_name'] for col in columns]
        
        for col_name, _ in missing_columns:
            if col_name in added_columns:
                print(f"✓ {col_name} - OK")
            else:
                print(f"✗ {col_name} - ERRO")
        
        await conn.close()
        
    except Exception as e:
        print(f'Erro geral: {e}')

asyncio.run(add_missing_columns())
