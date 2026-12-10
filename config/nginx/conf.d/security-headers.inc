# =============================================================================
# TelemetryFlow Uptime - Shared security headers
# =============================================================================
# nginx does NOT inherit server-level `add_header` into a `location` block that
# declares ANY `add_header` of its own. This snippet is therefore `include`d at
# server scope AND inside every location that sets its own header (static
# assets, html, health), so the security headers are never silently dropped.
# Not auto-loaded as a server block: nginx.conf only globs conf.d/*.conf (.inc).
# =============================================================================
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

# Content Security Policy — adjust origins per deployment.
# NOTE: 'unsafe-inline'/'unsafe-eval' are retained pending a nonce/hash migration
# that must be verified against the built SPA before tightening.
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' ws: wss: https://cloudflareinsights.com https://cdn.jsdelivr.net; frame-ancestors 'self';" always;
