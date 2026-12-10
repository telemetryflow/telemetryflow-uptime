<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Icon } from '@iconify/vue';
import { NTooltip } from 'naive-ui';
import TfoButton from '@/platform/components/buttons/TfoButton.vue';
import type { Widget } from '@/types';

const { t } = useI18n();

interface Props {
  widgets: Widget[];
  editMode?: boolean;
}

interface Emits {
  (e: 'update:widgets', widgets: Widget[]): void;
  (e: 'select-widget', widget: Widget): void;
  (e: 'remove-widget', widgetId: string): void;
}

const props = withDefaults(defineProps<Props>(), {
  editMode: true,
});

const emit = defineEmits<Emits>();

const draggedWidget = ref<Widget | null>(null);
const dragOverWidget = ref<Widget | null>(null);

function handleDragStart(widget: Widget, event: DragEvent) {
  if (!props.editMode) return;
  draggedWidget.value = widget;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/html', event.currentTarget as any);
  }
}

function handleDragOver(widget: Widget, event: DragEvent) {
  if (!props.editMode) return;
  event.preventDefault();
  dragOverWidget.value = widget;
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
}

function handleDragLeave() {
  dragOverWidget.value = null;
}

function handleDrop(targetWidget: Widget, event: DragEvent) {
  if (!props.editMode) return;
  event.preventDefault();

  if (!draggedWidget.value || draggedWidget.value.id === targetWidget.id) {
    draggedWidget.value = null;
    dragOverWidget.value = null;
    return;
  }

  // Swap positions
  const widgets = [...props.widgets];
  const draggedIndex = widgets.findIndex(w => w.id === draggedWidget.value!.id);
  const targetIndex = widgets.findIndex(w => w.id === targetWidget.id);

  if (draggedIndex !== -1 && targetIndex !== -1) {
    const tempPosition = { ...widgets[draggedIndex].position };
    widgets[draggedIndex].position = { ...widgets[targetIndex].position };
    widgets[targetIndex].position = tempPosition;

    emit('update:widgets', widgets);
  }

  draggedWidget.value = null;
  dragOverWidget.value = null;
}

function handleDragEnd() {
  draggedWidget.value = null;
  dragOverWidget.value = null;
}

function getWidgetSpanStyle(widget: Widget) {
  return {
    gridColumn: `span ${widget.position.w}`,
    gridRow: `span ${widget.position.h}`,
  };
}

function isBeingDragged(widget: Widget) {
  return draggedWidget.value?.id === widget.id;
}

function isBeingDraggedOver(widget: Widget) {
  return dragOverWidget.value?.id === widget.id;
}
</script>

<template>
  <div class="builder-grid">
    <div
      v-for="widget in widgets"
      :key="widget.id"
      class="builder-grid__cell"
      :class="{
        'is-editable': editMode,
        'is-dragging': isBeingDragged(widget),
        'is-drag-over': isBeingDraggedOver(widget),
      }"
      :style="getWidgetSpanStyle(widget)"
      :draggable="editMode"
      @dragstart="handleDragStart(widget, $event)"
      @dragover="handleDragOver(widget, $event)"
      @dragleave="handleDragLeave"
      @drop="handleDrop(widget, $event)"
      @dragend="handleDragEnd"
      @click="emit('select-widget', widget)"
    >
      <div
        v-if="editMode"
        class="builder-grid__bar"
      >
        <span class="builder-grid__handle">
          <Icon
            icon="carbon:draggable"
            class="builder-grid__grip"
          />
          {{ t('dashboards.builder.dragHint') }}
        </span>
        <div class="builder-grid__controls">
          <n-tooltip>
            <template #trigger>
              <TfoButton
                variant="ghost"
                size="sm"
                icon-only
                @click.stop="emit('select-widget', widget)"
              >
                <template #icon-left>
                  <Icon icon="carbon:settings" />
                </template>
              </TfoButton>
            </template>
            {{ t('dashboards.builder.widgetProperties') }}
          </n-tooltip>
          <n-tooltip>
            <template #trigger>
              <TfoButton
                variant="ghost"
                size="sm"
                icon-only
                @click.stop="emit('remove-widget', widget.id)"
              >
                <template #icon-left>
                  <Icon icon="carbon:trash-can" />
                </template>
              </TfoButton>
            </template>
            {{ t('dashboards.builder.widgetDelete') }}
          </n-tooltip>
        </div>
      </div>
      <div class="builder-grid__body">
        <slot :widget="widget" />
      </div>
      <div
        v-if="editMode"
        class="builder-grid__resize"
      >
        <Icon icon="carbon:arrows-horizontal" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/components/dashboards/draggable-grid.scss"></style>
