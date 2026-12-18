"""Create the LifeLane PostgreSQL role/database, migrate the schema and seed demo data."""

from __future__ import annotations

import argparse
import getpass
import os
import re
import secrets
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote_plus

import psycopg
from psycopg import sql

IDENTIFIER = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
BACKEND_DIR = Path(__file__).resolve().parent.parent


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default=os.getenv("PGHOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.getenv("PGPORT", "5432")))
    parser.add_argument("--admin-user", default=os.getenv("PGADMIN_USER", "postgres"))
    parser.add_argument("--admin-db", default=os.getenv("PGADMIN_DB", "postgres"))
    parser.add_argument("--db", default=os.getenv("LIFELANE_DB", "lifelane"))
    parser.add_argument("--db-user", default=os.getenv("LIFELANE_DB_USER", "lifelane"))
    parser.add_argument("--db-password", default=os.getenv("LIFELANE_DB_PASSWORD"))
    parser.add_argument("--env-file", type=Path, default=BACKEND_DIR / ".env")
    parser.add_argument("--write-env", action="store_true", help="Write DATABASE_URL to the backend .env file.")
    parser.add_argument("--skip-migrate", action="store_true")
    parser.add_argument("--skip-seed", action="store_true")
    return parser.parse_args()


def validate_identifiers(args: argparse.Namespace) -> None:
    for label, value in {
        "database name": args.db,
        "database user": args.db_user,
        "admin user": args.admin_user,
        "admin database": args.admin_db,
    }.items():
        if not IDENTIFIER.fullmatch(value):
            raise SystemExit(f"Invalid {label}: {value!r}")


def connect_admin(args: argparse.Namespace) -> psycopg.Connection:
    password = os.getenv("PGADMIN_PASSWORD") or None
    kwargs = {
        "host": args.host,
        "port": args.port,
        "user": args.admin_user,
        "dbname": args.admin_db,
        "connect_timeout": 8,
    }
    try:
        return psycopg.connect(password=password, **kwargs) if password else psycopg.connect(**kwargs)
    except psycopg.OperationalError as exc:
        message = str(exc).lower()
        can_prompt = sys.stdin.isatty() and ("password" in message or "authentication" in message)
        if not can_prompt:
            raise SystemExit(
                "Could not authenticate to PostgreSQL. Set PGADMIN_PASSWORD or run in an interactive terminal."
            ) from exc
        entered = getpass.getpass(f"PostgreSQL password for {args.admin_user}: ")
        try:
            return psycopg.connect(password=entered, **kwargs)
        except psycopg.OperationalError as retry_exc:
            raise SystemExit("PostgreSQL authentication failed.") from retry_exc


def create_database(args: argparse.Namespace, password: str) -> None:
    with connect_admin(args) as connection:
        connection.autocommit = True
        role_exists = connection.execute(
            "SELECT 1 FROM pg_roles WHERE rolname = %s", (args.db_user,)
        ).fetchone()
        if role_exists:
            connection.execute(
                sql.SQL("ALTER ROLE {} WITH LOGIN PASSWORD {}").format(
                    sql.Identifier(args.db_user), sql.Literal(password)
                )
            )
        else:
            connection.execute(
                sql.SQL("CREATE ROLE {} WITH LOGIN PASSWORD {}").format(
                    sql.Identifier(args.db_user), sql.Literal(password)
                )
            )

        database_exists = connection.execute(
            "SELECT 1 FROM pg_database WHERE datname = %s", (args.db,)
        ).fetchone()
        if database_exists:
            connection.execute(
                sql.SQL("ALTER DATABASE {} OWNER TO {}").format(
                    sql.Identifier(args.db), sql.Identifier(args.db_user)
                )
            )
        else:
            connection.execute(
                sql.SQL("CREATE DATABASE {} OWNER {}").format(
                    sql.Identifier(args.db), sql.Identifier(args.db_user)
                )
            )
        connection.execute(
            sql.SQL("GRANT ALL PRIVILEGES ON DATABASE {} TO {}").format(
                sql.Identifier(args.db), sql.Identifier(args.db_user)
            )
        )


def update_env_file(path: Path, database_url: str) -> None:
    lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    replaced = False
    for index, line in enumerate(lines):
        if line.strip().startswith("DATABASE_URL="):
            lines[index] = f"DATABASE_URL={database_url}"
            replaced = True
            break
    if not replaced:
        lines.append(f"DATABASE_URL={database_url}")
    path.write_text("\n".join(lines).rstrip() + "\n", encoding="utf-8")


def run_setup(database_url: str, skip_migrate: bool, skip_seed: bool) -> None:
    environment = os.environ.copy()
    environment["DATABASE_URL"] = database_url
    if not skip_migrate:
        subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=BACKEND_DIR,
            env=environment,
            check=True,
        )
    if not skip_seed:
        subprocess.run(
            [sys.executable, "-m", "app.seed"],
            cwd=BACKEND_DIR,
            env=environment,
            check=True,
        )


def main() -> None:
    args = parse_args()
    validate_identifiers(args)
    db_password = args.db_password or secrets.token_urlsafe(24)
    create_database(args, db_password)
    database_url = (
        f"postgresql+psycopg://{quote_plus(args.db_user)}:{quote_plus(db_password)}"
        f"@{args.host}:{args.port}/{quote_plus(args.db)}"
    )
    run_setup(database_url, args.skip_migrate, args.skip_seed)
    if args.write_env:
        update_env_file(args.env_file, database_url)
        print(f"PostgreSQL is ready. DATABASE_URL written to {args.env_file}.")
    else:
        print("PostgreSQL is ready. Set this in backend/.env:")
        print(f"DATABASE_URL={database_url}")


if __name__ == "__main__":
    main()
