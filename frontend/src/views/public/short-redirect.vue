<script setup lang="ts">
/**
 * Short URL resolver — /s/:code
 *
 * Calls GET /api/v2/public/graphs/s/:code (no auth required) to resolve the
 * 8-char short code → publicToken, then navigates to /public/graphs/:token.
 *
 * Shows a full-screen spinner while resolving. Redirects to 404 on failure.
 */
import { onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { NSpin } from "naive-ui";
import axios from "axios";
import { config } from "@/config";

const route = useRoute();
const router = useRouter();

// Public tokens are opaque url-safe identifiers. Validate the shape before
// navigating so a malformed/attacker-supplied value can never drive the path.
const PUBLIC_TOKEN_RE = /^[A-Za-z0-9_-]{8,}$/;

onMounted(async () => {
  const code = route.params.code as string;
  if (!code) {
    router.replace("/error/404");
    return;
  }

  try {
    const base = config.iamApiUrl || "";
    const { data } = await axios.get(`${base}/api/v2/public/graphs/s/${code}`);
    const token = data?.publicToken;
    if (typeof token === "string" && PUBLIC_TOKEN_RE.test(token)) {
      router.replace(`/public/graphs/${encodeURIComponent(token)}`);
    } else {
      router.replace("/error/404");
    }
  } catch {
    router.replace("/error/404");
  }
});
</script>

<template>
  <div
    style="
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background: var(--n-color, #0f1117);
    "
  >
    <n-spin size="large" />
  </div>
</template>
