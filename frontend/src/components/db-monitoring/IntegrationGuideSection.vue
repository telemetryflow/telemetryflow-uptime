<script setup lang="ts">
/**
 * IntegrationGuideSection — QAN Setup Guide for a database instance.
 *
 * Redesigned to use TFO components (TfoSectionCard, TfoIcon, TfoBadge,
 * TfoButton) instead of inline-styled raw divs. All colors come from TFO
 * CSS variables (var(--n-*) / var(--tfo-*)) so the section renders
 * correctly in both light and dark themes — no hardcoded hex.
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  NCode,
  NCollapse,
  NCollapseItem,
  NAlert,
  useMessage,
} from 'naive-ui';
import {
  TfoIcon,
  TfoBadge,
  TfoButton,
  TfoSectionCard,
} from '@/platform';
import type { DatabaseInstance } from '@/types/db-monitoring-inventory';
import { resolveSetupGuide, resolveDbTypeLabel } from './setup-guides';

const props = defineProps<{
  instance: DatabaseInstance;
}>();

const { t } = useI18n();
const message = useMessage();

const guide = computed(() => resolveSetupGuide(props.instance));
const dbTypeLabel = computed(() => resolveDbTypeLabel(props.instance));

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).then(() => {
    message.success(t('monitoring.database.inventory.copiedToClipboard'));
  });
}

const activeSteps = ref<string[]>([]);

/**
 * Solid accent per step index for the numbered circle. Uses fixed, saturated
 * brand accents (identical in light & dark) so the circle always paints and the
 * white step number stays readable in BOTH themes — the naive `var(--n-*-color)`
 * tokens did not resolve to a solid fill in this context, leaving white numbers
 * on no background (invisible in light theme).
 */
function stepAccent(idx: number): string {
  const accents = ['#0d9488', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444'];
  return accents[idx % accents.length];
}

const prerequisites = computed(() => [
  {
    icon: 'carbon:user-certification',
    html: t('monitoring.database.inventory.guidePrereqRoot'),
  },
  {
    icon: 'carbon:terminal',
    html: t('monitoring.database.inventory.guidePrereqRunOnServer'),
  },
  {
    icon: 'carbon:time',
    html: t('monitoring.database.inventory.guidePrereqEstimate'),
  },
]);
</script>

<template>
  <div class="integration-guide">
    <!-- Intro -->
    <TfoSectionCard
      :title="t('monitoring.database.inventory.guideTitle', { type: dbTypeLabel })"
      icon="carbon:user-role"
    >
      <template #actions>
        <TfoBadge variant="info">
          {{ guide.steps.length }} {{ t('monitoring.database.inventory.guideStepsCount') }}
        </TfoBadge>
      </template>
      <p class="integration-guide__intro">
        {{ guide.intro }}
      </p>
    </TfoSectionCard>

    <!-- Prerequisites -->
    <TfoSectionCard
      :title="t('monitoring.database.inventory.guidePrerequisites')"
      icon="carbon:checkmark-outline"
    >
      <template #actions>
        <TfoBadge variant="warning">
          <TfoIcon
            icon="carbon:warning-alt"
            :size="11"
          />
          {{ t('monitoring.database.inventory.guideReadFirst') }}
        </TfoBadge>
      </template>
      <ul class="integration-guide__prereq">
        <li
          v-for="item in prerequisites"
          :key="item.icon"
          class="integration-guide__prereq-item"
        >
          <TfoIcon
            :icon="item.icon"
            :size="16"
            class="integration-guide__prereq-icon"
          />
          <span v-html="item.html" />
        </li>
      </ul>
    </TfoSectionCard>

    <!-- Steps -->
    <TfoSectionCard
      :title="t('monitoring.database.inventory.guideStepByStep')"
      icon="carbon:list-numbered"
    >
      <template #actions>
        <TfoBadge variant="success">
          <TfoIcon
            icon="carbon:time"
            :size="11"
          />
          {{ t('monitoring.database.inventory.guideEstimatedTime') }}
        </TfoBadge>
      </template>
      <NCollapse
        v-model:expanded-names="activeSteps"
        :default-expanded-names="['0']"
        accordion
        arrow-placement="left"
        class="integration-guide__collapse"
      >
        <NCollapseItem
          v-for="(step, idx) in guide.steps"
          :key="idx"
          :name="String(idx)"
        >
          <template #header>
            <div class="integration-guide__step-header">
              <span
                class="integration-guide__step-num"
                :style="{ background: stepAccent(idx) }"
              >
                <TfoIcon
                  v-if="activeSteps.includes(String(idx))"
                  icon="carbon:caret-down"
                  :size="14"
                />
                <template v-else>{{ idx + 1 }}</template>
              </span>
              <span class="integration-guide__step-title">{{ step.title }}</span>
              <TfoBadge
                v-if="step.warning"
                variant="warning"
              >
                <TfoIcon
                  icon="carbon:warning"
                  :size="11"
                />
                {{ t('monitoring.database.inventory.guideCaution') }}
              </TfoBadge>
            </div>
          </template>

          <div class="integration-guide__step-body">
            <p class="integration-guide__step-desc">
              {{ step.description }}
            </p>

            <NAlert
              v-if="step.warning"
              type="warning"
              :show-icon="true"
              class="integration-guide__alert"
            >
              {{ step.warning }}
            </NAlert>

            <div
              v-for="(snippet, sIdx) in step.snippets"
              :key="sIdx"
              class="integration-guide__snippet"
            >
              <div class="integration-guide__snippet-head">
                <div class="integration-guide__snippet-label">
                  <TfoIcon
                    icon="carbon:code"
                    :size="14"
                  />
                  <span>{{ snippet.label }}</span>
                </div>
                <TfoButton
                  size="sm"
                  variant="ghost"
                  @click="copyToClipboard(snippet.code)"
                >
                  <template #icon-left>
                    <TfoIcon icon="carbon:copy" />
                  </template>
                  {{ t('common.copy') }}
                </TfoButton>
              </div>
              <div class="integration-guide__snippet-code">
                <NCode
                  :code="snippet.code"
                  :language="snippet.language"
                  :hljs="undefined"
                  word-wrap
                />
              </div>
              <p
                v-if="snippet.description"
                class="integration-guide__snippet-desc"
              >
                {{ snippet.description }}
              </p>
            </div>
          </div>
        </NCollapseItem>
      </NCollapse>
    </TfoSectionCard>

    <!-- Need Help -->
    <TfoSectionCard
      :title="t('monitoring.database.inventory.guideNeedHelp')"
      icon="carbon:help"
    >
      <div class="integration-guide__help">
        <TfoIcon
          icon="carbon:document"
          :size="20"
          class="integration-guide__help-icon"
        />
        <span>{{ t('monitoring.database.inventory.guideHelpText') }}</span>
      </div>
    </TfoSectionCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/components/integration-guide-section.scss"></style>
