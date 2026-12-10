// Runtime config — injected by docker-entrypoint-viz.sh in container deployments.
// In local dev this file is served as-is (empty defaults) so the app loads without 404.
window.RUNTIME_CONFIG = window.RUNTIME_CONFIG || {};
