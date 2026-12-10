#!/bin/sh
# =============================================================================
# Runtime environment injection for TelemetryFlow-Viz
#
# Generates /tmp/runtime-config.js from container env vars.
# /usr/share/nginx/html/runtime-config.js is a symlink to this file.
# This allows Helm ConfigMap values to override build-time defaults without
# rebuilding the Docker image.
#
# Only non-empty TELEMETRYFLOW_* env vars are written; the frontend config
# falls back to build-time values for anything not set at runtime.
# =============================================================================

TARGET="/tmp/runtime-config.js"

{
  echo "// Auto-generated at container startup — do not edit"
  echo "window.__TELEMETRYFLOW_RUNTIME__ = {"

  # Iterate over all TELEMETRYFLOW_* environment variables
  env | grep '^TELEMETRYFLOW_' | sort | while IFS='=' read -r key value; do
    # Skip empty values — let build-time defaults apply
    [ -z "$value" ] && continue
    # Emit as a JSON double-quoted string. Strip CR/LF first (env values are
    # single-line), then escape backslash BEFORE double-quote so a value
    # containing \ or " cannot break out of the string or inject JS.
    clean=$(printf '%s' "$value" | tr -d '\r\n')
    escaped=$(printf '%s' "$clean" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')
    printf '  "%s": "%s",\n' "$key" "$escaped"
  done

  echo "};"
} > "$TARGET"

echo "[entrypoint] Runtime config written to $TARGET"

# Start nginx
exec nginx -g 'daemon off;'
