/**
 * useDeploymentDetail — detail composable: loads one deployment + its status
 * timeline. Fails closed (null deployment / empty timeline) on error.
 */
import { onMounted, ref } from "vue";
import {
  deploymentTrackingApi,
  type Deployment,
  type DeploymentTimelineEntry,
} from "@/api/deployment-tracking";

export function useDeploymentDetail(id: string) {
  const loading = ref(false);
  const deployment = ref<Deployment | null>(null);
  const timeline = ref<DeploymentTimelineEntry[]>([]);

  async function load() {
    loading.value = true;
    try {
      const [dep, tl] = await Promise.all([
        deploymentTrackingApi.getDeployment(id),
        deploymentTrackingApi.getTimeline(id),
      ]);
      deployment.value = dep;
      timeline.value = tl;
    } catch {
      deployment.value = null;
      timeline.value = [];
    } finally {
      loading.value = false;
    }
  }

  onMounted(() => void load());

  return { loading, deployment, timeline, load };
}
