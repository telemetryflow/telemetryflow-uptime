<template>
  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">
    <!-- Selected context chips -->
    <span
      v-for="tag in selectedTags"
      :key="tag.contextType"
      style="display:inline-flex;align-items:center;gap:4px;padding:2px 6px 2px 8px;border-radius:999px;font-size:11px;line-height:1.6;background:rgba(99,102,241,0.12);border:1px solid rgba(99,102,241,0.35);color:var(--text-primary)"
    >
      <TfoIcon :icon="tag.icon" :size="12" color="#6366f1" />
      <span style="max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ tag.label }}</span>
      <button
        type="button"
        title="Remove context"
        style="display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border:none;background:transparent;color:inherit;cursor:pointer;padding:0"
        @click="toggle(tag.contextType)"
      >
        <TfoIcon icon="ion:close-outline" :size="12" />
      </button>
    </span>

    <!-- Add-context popover -->
    <n-popover
      v-model:show="showPicker"
      trigger="click"
      placement="top-start"
      :z-index="2147483647"
      style="padding:0"
    >
      <template #trigger>
        <button
          type="button"
          style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;line-height:1.6;background:var(--bg-secondary);border:1px dashed var(--border-subtle);color:var(--text-muted);cursor:pointer"
        >
          <TfoIcon icon="ion:pricetags-outline" :size="12" />
          {{ modelValue.length ? 'Add context' : 'Tag contexts' }}
        </button>
      </template>

      <div style="width:280px;display:flex;flex-direction:column;max-height:340px">
        <div style="padding:8px 8px 4px">
          <n-input
            ref="searchRef"
            v-model:value="search"
            size="small"
            clearable
            placeholder="Search features..."
          >
            <template #prefix>
              <TfoIcon icon="ion:search-outline" :size="14" />
            </template>
          </n-input>
        </div>
        <div style="flex:1;overflow-y:auto;padding:4px">
          <button
            v-for="option in filteredOptions"
            :key="option.contextType"
            type="button"
            :style="{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '6px 8px',
              borderRadius: 'var(--radius-md)',
              border: 'none',
              background: isSelected(option.contextType) ? 'rgba(99,102,241,0.12)' : 'transparent',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              fontSize: '13px',
              textAlign: 'left',
            }"
            @click="toggle(option.contextType)"
          >
            <TfoIcon :icon="option.icon" :size="16" :color="isSelected(option.contextType) ? '#6366f1' : undefined" />
            <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ option.label }}</span>
            <TfoIcon
              v-if="isSelected(option.contextType)"
              icon="ion:checkmark-outline"
              :size="16"
              color="#6366f1"
            />
          </button>
          <div
            v-if="filteredOptions.length === 0"
            style="padding:12px;text-align:center;font-size:12px;color:var(--text-muted)"
          >
            No matching features
          </div>
        </div>
        <div
          v-if="modelValue.length > 0"
          style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;border-top:1px solid var(--border-subtle);font-size:11px;color:var(--text-muted)"
        >
          <span>{{ modelValue.length }} selected</span>
          <button
            type="button"
            style="border:none;background:transparent;color:#6366f1;cursor:pointer;font-size:11px;padding:0"
            @click="clearAll"
          >
            Clear all
          </button>
        </div>
      </div>
    </n-popover>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from "vue";
import { NPopover, NInput } from "naive-ui";
import type { InputInst } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { ContextType } from "@/types/llm";
import { getTaggableContexts } from "@/composables/useLLMContext";

const props = defineProps<{
  modelValue: ContextType[];
  /** Bump to programmatically open + focus the picker (Ask TFO-Assistant). */
  focusSignal?: number;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: ContextType[]): void;
}>();

const options = getTaggableContexts();
const showPicker = ref(false);
const search = ref("");
const searchRef = ref<InputInst | null>(null);

const selectedTags = computed(() =>
  props.modelValue
    .map((ct) => options.find((o) => o.contextType === ct))
    .filter((o): o is (typeof options)[number] => !!o),
);

const filteredOptions = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return options;
  // Match every whitespace-separated term against the option's searchable
  // keywords (label + description + side-menu terminology + aliases), so a
  // search using left-nav wording (e.g. "kubernetes", "database") finds the
  // matching feature even when its short badge label differs (e.g. "K8S …").
  const terms = q.split(/\s+/).filter(Boolean);
  return options.filter((o) =>
    terms.every((t) => o.keywords.includes(t)),
  );
});

function isSelected(contextType: ContextType): boolean {
  return props.modelValue.includes(contextType);
}

function toggle(contextType: ContextType) {
  const next = isSelected(contextType)
    ? props.modelValue.filter((c) => c !== contextType)
    : [...props.modelValue, contextType];
  emit("update:modelValue", next);
}

function clearAll() {
  emit("update:modelValue", []);
}

// Focus search when the popover opens
watch(showPicker, (open) => {
  if (open) {
    nextTick(() => searchRef.value?.focus());
  } else {
    search.value = "";
  }
});

// Programmatic open (Ask TFO-Assistant nav item)
watch(
  () => props.focusSignal,
  (val, prev) => {
    if (val !== undefined && val !== prev) {
      showPicker.value = true;
    }
  },
);
</script>
