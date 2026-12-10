/**
 * useReleaseDetail — Release Detail composable (Signals → APM → Error Tracking,
 * Phase 2). Loads one release, its debug artifacts (source maps) and the issues
 * first seen in it. Owns the artifact upload handler. Fails closed on error.
 */
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import {
  errorTrackingApi,
  type ErrorRelease,
  type ReleaseArtifact,
  type ErrorIssue,
  type UploadArtifactBody,
} from "@/api/error-tracking";

export function useReleaseDetail() {
  const route = useRoute();

  const version = computed(() => String(route.params.version ?? ""));

  const loading = ref(false);
  const uploading = ref(false);
  const release = ref<ErrorRelease | null>(null);
  const artifacts = ref<ReleaseArtifact[]>([]);
  const issues = ref<ErrorIssue[]>([]);

  async function fetchArtifacts() {
    if (!version.value) return;
    artifacts.value = await errorTrackingApi.listArtifacts(version.value);
  }

  async function load() {
    if (!version.value) return;
    loading.value = true;
    try {
      const rel = await errorTrackingApi.getRelease(version.value);
      release.value = rel;
      const [arts, iss] = await Promise.all([
        errorTrackingApi.listArtifacts(version.value),
        errorTrackingApi.listIssues({ release: version.value }),
      ]);
      artifacts.value = arts;
      issues.value = iss.data;
    } catch (err: any) {
      console.error("[ErrorTracking] release detail load error:", err?.response?.data ?? err?.message ?? err);
      release.value = null;
      artifacts.value = [];
      issues.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function uploadArtifact(body: UploadArtifactBody) {
    if (!version.value) return;
    uploading.value = true;
    try {
      await errorTrackingApi.uploadArtifact(version.value, body);
      await fetchArtifacts();
    } catch (err: any) {
      console.error("[ErrorTracking] upload artifact error:", err?.response?.data ?? err?.message ?? err);
    } finally {
      uploading.value = false;
    }
  }

  onMounted(load);
  watch(version, load);

  return { version, loading, uploading, release, artifacts, issues, uploadArtifact };
}
