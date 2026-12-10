<script setup lang="ts">
/**
 * Deployment Detail (Operations → Deployments). Thin orchestrator: header →
 * mandatory stat row (4 cards) → status timeline. State lives in
 * useDeploymentDetail.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { TfoPageHeader, TfoStatCard, TfoButton } from "@/platform";
import { DeploymentTimelineSection } from "./components";
import { useDeploymentDetail } from "./useDeploymentDetail";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const id = String(route.params.id ?? "");
const { loading, deployment, timeline } = useDeploymentDetail(id);

const headerTitle = computed(() =>
  deployment.value
    ? `${deployment.value.service} · ${deployment.value.version}`
    : t("operations.deployments.detail.title"),
);
const headerSubtitle = computed(() =>
  deployment.value
    ? `${deployment.value.environment} · ${t(`operations.deployments.status.${deployment.value.status}`)}`
    : t("operations.deployments.detail.subtitle"),
);

function goBack() {
  router.push("/operations/deployments");
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="headerTitle"
      :subtitle="headerSubtitle"
      icon="carbon:rocket"
    >
      <template #actions>
        <TfoButton variant="ghost" size="sm" @click="goBack">
          <template #icon-left>
            <i class="i-carbon-arrow-left" />
          </template>
          {{ t('operations.deployments.detail.back') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('operations.deployments.col.status')"
        :value="deployment ? t(`operations.deployments.status.${deployment.status}`) : '—'"
        icon="carbon:flag"
        accent="primary"
      />
      <TfoStatCard
        :label="t('operations.deployments.col.environment')"
        :value="deployment?.environment ?? '—'"
        icon="carbon:deployment-pattern"
        accent="info"
      />
      <TfoStatCard
        :label="t('operations.deployments.col.version')"
        :value="deployment?.version ?? '—'"
        icon="carbon:tag"
        accent="success"
      />
      <TfoStatCard
        :label="t('operations.deployments.col.provider')"
        :value="deployment?.provider ?? '—'"
        icon="carbon:branch"
        accent="warning"
      />
    </div>

    <DeploymentTimelineSection :entries="timeline" :loading="loading" />
  </div>
</template>
