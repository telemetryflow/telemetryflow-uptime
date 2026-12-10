<script setup lang="ts">
import { ref, watch } from 'vue';
import { Icon } from '@iconify/vue';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';
import type { Dashboard } from '@/types';
import { getTagColor } from '@/utils';

interface Props {
  dashboard: Dashboard | null;
  show: boolean;
}

interface Emits {
  (e: 'update:show', value: boolean): void;
  (e: 'update:dashboard', updates: Partial<Dashboard>): void;
  (e: 'close'): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();

const localDashboard = ref<Partial<Dashboard>>({});

watch(() => props.dashboard, (newDashboard) => {
  if (newDashboard) {
    localDashboard.value = {
      title: newDashboard.title,
      description: newDashboard.description,
      tags: [...(newDashboard.tags || [])],
      timeRange: { ...newDashboard.timeRange },
      refreshInterval: newDashboard.refreshInterval,
    };
  }
}, { immediate: true });

const timeRangePresets = [
  { label: 'Last 5 minutes', value: { from: 'now-5m', to: 'now' } },
  { label: 'Last 15 minutes', value: { from: 'now-15m', to: 'now' } },
  { label: 'Last 30 minutes', value: { from: 'now-30m', to: 'now' } },
  { label: 'Last 1 hour', value: { from: 'now-1h', to: 'now' } },
  { label: 'Last 3 hours', value: { from: 'now-3h', to: 'now' } },
  { label: 'Last 6 hours', value: { from: 'now-6h', to: 'now' } },
  { label: 'Last 12 hours', value: { from: 'now-12h', to: 'now' } },
  { label: 'Last 24 hours', value: { from: 'now-24h', to: 'now' } },
  { label: 'Last 7 days', value: { from: 'now-7d', to: 'now' } },
  { label: 'Last 30 days', value: { from: 'now-30d', to: 'now' } },
];

const refreshIntervals = [
  { label: 'Off', value: 0 },
  { label: '5s', value: 5000 },
  { label: '10s', value: 10000 },
  { label: '30s', value: 30000 },
  { label: '1m', value: 60000 },
  { label: '5m', value: 300000 },
  { label: '15m', value: 900000 },
  { label: '30m', value: 1800000 },
  { label: '1h', value: 3600000 },
];

const newTag = ref('');

function addTag() {
  if (newTag.value.trim() && localDashboard.value.tags) {
    if (!localDashboard.value.tags.includes(newTag.value.trim())) {
      localDashboard.value.tags.push(newTag.value.trim());
    }
    newTag.value = '';
  }
}

function removeTag(tag: string) {
  if (localDashboard.value.tags) {
    localDashboard.value.tags = localDashboard.value.tags.filter(t => t !== tag);
  }
}

function handleSave() {
  emit('update:dashboard', localDashboard.value);
  emit('close');
}

function handleClose() {
  emit('update:show', false);
  emit('close');
}
</script>

<template>
  <n-drawer
    :show="show"
    :width="400"
    placement="right"
    @update:show="emit('update:show', $event)"
  >
    <n-drawer-content
      title="Dashboard Properties"
      closable
    >
      <template #header>
        <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--border-subtle)">
          <Icon
            icon="carbon:settings"
            style="font-size:20px;color:var(--primary)"
          />
          <span>Dashboard Properties</span>
        </div>
      </template>

      <div
        v-if="localDashboard"
        style="display:flex;flex-direction:column;gap:16px;padding:20px"
      >
        <n-collapse default-expanded-names="['general', 'time']">
          <!-- General Settings -->
          <n-collapse-item
            title="General"
            name="general"
          >
            <n-form label-placement="top">
              <n-form-item label="Dashboard Name">
                <n-input
                  v-model:value="localDashboard.title"
                  placeholder="Enter dashboard name..."
                />
              </n-form-item>

              <n-form-item label="Description (Optional)">
                <n-input
                  v-model:value="localDashboard.description"
                  type="textarea"
                  placeholder="Enter description..."
                  :rows="3"
                />
              </n-form-item>

              <n-form-item label="Tags">
                <div style="display:flex;gap:8px;margin-bottom:8px">
                  <div
                    v-if="localDashboard.tags && localDashboard.tags.length > 0"
                    style="display:flex;flex-wrap:wrap;gap:6px"
                  >
                    <n-tag
                      v-for="tag in localDashboard.tags"
                      :key="tag"
                      closable
                      size="small"
                      :bordered="true"
                      :style="{
                        backgroundColor: getTagColor(tag).bg,
                        color: getTagColor(tag).color,
                        borderColor: getTagColor(tag).color,
                      }"
                      @close="removeTag(tag)"
                    >
                      {{ tag }}
                    </n-tag>
                  </div>
                  <n-input
                    v-model:value="newTag"
                    size="small"
                    placeholder="Add tag..."
                    @keyup.enter="addTag"
                  >
                    <template #suffix>
                      <TfoButton
                        variant="ghost"
                        @click="addTag"
                      >
                        <template #icon>
                          <Icon icon="carbon:add" />
                        </template>
                      </TfoButton>
                    </template>
                  </n-input>
                </div>
              </n-form-item>
            </n-form>
          </n-collapse-item>

          <!-- Time Range -->
          <n-collapse-item
            title="Time Range"
            name="time"
          >
            <n-form label-placement="top">
              <n-form-item label="Quick Ranges">
                <n-select
                  :value="JSON.stringify(localDashboard.timeRange)"
                  :options="timeRangePresets.map(p => ({
                    label: p.label,
                    value: JSON.stringify(p.value)
                  }))"
                  placeholder="Select time range..."
                  @update:value="(val: string) => localDashboard.timeRange = JSON.parse(val)"
                />
              </n-form-item>

              <n-grid
                cols="2"
                x-gap="12"
              >
                <n-grid-item>
                  <n-form-item label="From">
                    <n-input
                      v-model:value="localDashboard.timeRange!.from"
                      placeholder="e.g., now-1h"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="To">
                    <n-input
                      v-model:value="localDashboard.timeRange!.to"
                      placeholder="e.g., now"
                    />
                  </n-form-item>
                </n-grid-item>
              </n-grid>
            </n-form>
          </n-collapse-item>

          <!-- Refresh Settings -->
          <n-collapse-item
            title="Refresh"
            name="refresh"
          >
            <n-form label-placement="top">
              <n-form-item label="Auto-refresh Interval">
                <n-select
                  v-model:value="localDashboard.refreshInterval"
                  :options="refreshIntervals"
                  placeholder="Select refresh interval..."
                />
              </n-form-item>

              <n-alert
                type="info"
                size="small"
              >
                Auto-refresh will update all widgets at the specified interval.
                Set to "Off" to disable.
              </n-alert>
            </n-form>
          </n-collapse-item>
        </n-collapse>
      </div>

      <template #footer>
        <div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;padding:16px 20px">
          <TfoButton @click="handleClose">
            Cancel
          </TfoButton>
          <TfoButton
            variant="primary"
            @click="handleSave"
          >
            <template #icon>
              <Icon icon="carbon:checkmark" />
            </template>
            Save Changes
          </TfoButton>
        </div>
      </template>
    </n-drawer-content>
  </n-drawer>
</template>
