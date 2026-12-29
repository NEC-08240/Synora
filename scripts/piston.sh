#!/bin/sh
# Creates the C/C++ code runner inside WSL. Safe to re-run. See docs/technical/practice-execution.md.
set -e
NAME=${NAME:-piston}
PORT=${PORT:-2000}
IMG=ghcr.io/engineer-man/piston@sha256:2f66b7456189c4d713aa986d98eccd0b6ee16d26c7ec5f21b30e942756fd127a
if docker inspect "$NAME" >/dev/null 2>&1; then
  docker start "$NAME" >/dev/null
else
  docker run -d --name "$NAME" --restart unless-stopped --privileged -p "127.0.0.1:$PORT:2000" \
    -v "${NAME}_packages:/piston/packages" --memory 768m --pids-limit 256 --cpus 2 \
    -e PISTON_MAX_CONCURRENT_JOBS=2 -e PISTON_RUN_TIMEOUT=5000 -e PISTON_COMPILE_TIMEOUT=10000 \
    -e PISTON_RUN_MEMORY_LIMIT=100663296 -e PISTON_COMPILE_MEMORY_LIMIT=201326592 -e PISTON_MAX_PROCESS_COUNT=32 \
    -e PISTON_OUTPUT_MAX_SIZE=65536 "$IMG" >/dev/null
fi
api="http://localhost:$PORT/api/v2"
for i in $(seq 60); do curl -sf "$api/runtimes" >/dev/null && break; sleep 2; done
if ! curl -sf "$api/runtimes" | grep -q '"c++"'; then
  echo 'Installing gcc (a few minutes on first run)...'
  curl -sf -X POST "$api/packages" -H 'Content-Type: application/json' -d '{"language":"gcc","version":"10.2.0"}'
  echo
fi
curl -sf "$api/runtimes" | grep -q '"c++"' && echo 'Code runner ready.'
