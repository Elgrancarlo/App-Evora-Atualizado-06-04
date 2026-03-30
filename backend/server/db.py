"""Thin delegation layer for thread operations.

All actual database work is now handled by the consolidated asyncpg pool
in database.py. This module re-exports the functions that server/main.py
imports so existing call sites don't need to change.

Previously this module maintained its own psycopg AsyncConnectionPool,
creating a second pool to the same database. That pool has been eliminated.
"""

import sys
import os

# Ensure the parent backend directory is importable
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import (
    init_pool,
    close_pool,
    insert_thread,
    get_thread_created_at,
    list_threads,
)

# init_database() in database.py already creates the threads table,
# so ensure_threads_table is now a no-op kept for call-site compatibility.
async def ensure_threads_table() -> None:
    """No-op: threads table is created by database.init_database() on pool init."""
    pass


__all__ = [
    "init_pool",
    "close_pool",
    "ensure_threads_table",
    "insert_thread",
    "get_thread_created_at",
    "list_threads",
]
