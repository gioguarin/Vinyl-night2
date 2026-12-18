#!/bin/sh
set -e
mkdir -p /app/.data
if [ ! -f /app/.data/vinyl.db ]; then
  cp /app/prisma/seed-empty.db /app/.data/vinyl.db
else
  # Idempotent schema guards for existing persistent SQLite databases
  HAS_RATING=$(sqlite3 /app/.data/vinyl.db "SELECT COUNT(*) FROM pragma_table_info('Track') WHERE name='rating';" || echo "0")
  if [ "$HAS_RATING" = "0" ]; then
    sqlite3 /app/.data/vinyl.db 'ALTER TABLE "Track" ADD COLUMN "rating" INTEGER NOT NULL DEFAULT 0;'
  fi
  HAS_UP=$(sqlite3 /app/.data/vinyl.db "SELECT COUNT(*) FROM pragma_table_info('Track') WHERE name='upvotes';" || echo "0")
  if [ "$HAS_UP" = "0" ]; then
    sqlite3 /app/.data/vinyl.db 'ALTER TABLE "Track" ADD COLUMN "upvotes" INTEGER NOT NULL DEFAULT 0;'
  fi
  HAS_DOWN=$(sqlite3 /app/.data/vinyl.db "SELECT COUNT(*) FROM pragma_table_info('Track') WHERE name='downvotes';" || echo "0")
  if [ "$HAS_DOWN" = "0" ]; then
    sqlite3 /app/.data/vinyl.db 'ALTER TABLE "Track" ADD COLUMN "downvotes" INTEGER NOT NULL DEFAULT 0;'
  fi
  HAS_LOCKED=$(sqlite3 /app/.data/vinyl.db "SELECT COUNT(*) FROM pragma_table_info('Event') WHERE name='locked';" || echo "0")
  if [ "$HAS_LOCKED" = "0" ]; then
    sqlite3 /app/.data/vinyl.db 'ALTER TABLE "Event" ADD COLUMN "locked" BOOLEAN NOT NULL DEFAULT false;'
  fi
  HAS_UNLISTED=$(sqlite3 /app/.data/vinyl.db "SELECT COUNT(*) FROM pragma_table_info('Event') WHERE name='unlisted';" || echo "0")
  if [ "$HAS_UNLISTED" = "0" ]; then
    sqlite3 /app/.data/vinyl.db 'ALTER TABLE "Event" ADD COLUMN "unlisted" BOOLEAN NOT NULL DEFAULT false;'
  fi
fi
exec node server.js
