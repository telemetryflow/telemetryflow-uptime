<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import {
  NGrid,
  NGi,
  NTag,
  NTime,
  NText,
  NAlert,
  NSpin,
  NTooltip,
  useMessage,
} from "naive-ui";
import { retentionApi } from "@/api/retention";
import type { RetentionStatistics } from "@/types/retention";
import { DATA_TYPES } from "@/types/retention";

const { t } = useI18n();
const message = useMessage();

const statistics = ref<RetentionStatistics[]>([]);
const statsLoading = ref(false);

async function fetchStatistics() {
  statsLoading.value = true;
  try {
    statistics.value = await retentionApi.getStatistics();
  } catch (error) {
    message.error(t("settings.retention.messages.fetchStatsFailed"));
    console.error(error);
  } finally {
    statsLoading.value = false;
  }
}

onMounted(() => {
  fetchStatistics();
});

/** Format a millisecond timestamp as a short local date for policy descriptions. */
function formatCutoff(ts: number): string {
  return new Date(ts).toLocaleDateString();
}
</script>

<template>
  <div class="statistic-policies">
    <NSpin :show="statsLoading">
      <NGrid
        :cols="2"
        :x-gap="16"
        :y-gap="16"
      >
        <NGi
          v-for="s in statistics"
          :key="`stats-${s.dataType}`"
        >
          <div class="stats-card">
            <div class="stats-card-header">
              <div class="stats-card-title">
                <TfoIcon
                  :icon="DATA_TYPES[s.dataType].icon"
                  class="stats-card-icon"
                />
                <span>{{ DATA_TYPES[s.dataType].label }}</span>
              </div>
              <NTag
                :color="{
                  color: `${DATA_TYPES[s.dataType].hexColor}26`,
                  borderColor: DATA_TYPES[s.dataType].hexColor,
                  textColor: DATA_TYPES[s.dataType].hexColor,
                }"
                size="small"
              >
                {{ t('settings.retention.stats.recordsCount', { n: s.totalRecords.toLocaleString() }) }}
              </NTag>
            </div>
            <table class="stats-info-table">
              <tbody>
                <tr>
                  <td class="stats-label">
                    {{ t('settings.retention.stats.totalRecords') }}
                  </td>
                  <td class="stats-value">
                    {{ s.totalRecords.toLocaleString() }}
                  </td>
                  <td class="stats-label">
                    {{ t('settings.retention.stats.estimatedSize') }}
                  </td>
                  <td class="stats-value">
                    {{ s.estimatedSize }}
                  </td>
                </tr>
                <tr>
                  <td class="stats-label">
                    {{ t('settings.retention.stats.oldestRecord') }}
                  </td>
                  <td class="stats-value">
                    <NTime
                      v-if="s.oldestRecord"
                      :time="s.oldestRecord"
                      type="relative"
                    />
                    <span
                      v-else
                      class="stats-none"
                    >{{ t('common.none') }}</span>
                  </td>
                  <td class="stats-label">
                    {{ t('settings.retention.stats.newestRecord') }}
                  </td>
                  <td class="stats-value">
                    <NTime
                      v-if="s.newestRecord"
                      :time="s.newestRecord"
                      type="relative"
                    />
                    <span
                      v-else
                      class="stats-none"
                    >{{ t('common.none') }}</span>
                  </td>
                </tr>
                <tr>
                  <td class="stats-label">
                    {{ t('settings.retention.stats.activePolicy') }}
                  </td>
                  <td class="stats-value">
                    <NTooltip
                      v-if="s.retentionPolicy"
                      trigger="hover"
                    >
                      <template #trigger>
                        <NTag
                          type="info"
                          size="small"
                        >
                          {{ s.retentionPolicy.name }}
                        </NTag>
                      </template>
                      {{ t('settings.retention.stats.policyTooltip', {
                        name: s.retentionPolicy.name,
                        days: s.retentionPolicy.retentionDays,
                        type: DATA_TYPES[s.dataType].label,
                        cutoff: formatCutoff(s.retentionPolicy.cutoffDate),
                      }) }}
                    </NTooltip>
                    <span
                      v-else
                      class="stats-none"
                    >{{ t('common.none') }}</span>
                  </td>
                  <td class="stats-label">
                    {{ t('settings.retention.stats.recordsToDelete') }}
                  </td>
                  <td class="stats-value">
                    <NText
                      v-if="s.recordsToDelete"
                      type="error"
                      strong
                    >
                      {{ s.recordsToDelete.toLocaleString() }}
                    </NText>
                    <span
                      v-else
                      class="stats-none"
                    >0</span>
                  </td>
                </tr>
                <tr>
                  <td class="stats-label">
                    {{ t('settings.retention.stats.policyDescription') }}
                  </td>
                  <td
                    class="stats-value"
                    colspan="3"
                  >
                    <span v-if="s.retentionPolicy">
                      {{ t('settings.retention.stats.policyDescriptionText', {
                        type: DATA_TYPES[s.dataType].label,
                        days: s.retentionPolicy.retentionDays,
                        cutoff: formatCutoff(s.retentionPolicy.cutoffDate),
                      }) }}
                    </span>
                    <span
                      v-else
                      class="stats-none"
                    >{{ t('settings.retention.stats.noPolicyDescription') }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </NGi>
      </NGrid>
    </NSpin>

    <NAlert
      type="info"
      style="margin-top: 16px"
    >
      <template #icon>
        <TfoIcon icon="carbon:information" />
      </template>
      {{ t('settings.retention.stats.enforcementNote') }}
    </NAlert>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/retention/components/StatisticPolicies.scss"></style>
