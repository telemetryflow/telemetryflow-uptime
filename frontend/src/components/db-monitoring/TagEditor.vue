<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { TfoButton, TfoInput, TfoSelect } from "@/platform";

export interface TagEntry {
  key: string;
  value: string;
}

const props = defineProps<{
  modelValue: TagEntry[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: TagEntry[]];
}>();

const predefinedKeys = [
  { label: "environment", value: "environment" },
  { label: "team", value: "team" },
  { label: "application", value: "application" },
  { label: "tier", value: "tier" },
  { label: "cost_center", value: "cost_center" },
  { label: "region", value: "region" },
  { label: "owner", value: "owner" },
  { label: "service", value: "service" },
];

function addTag() {
  emit("update:modelValue", [...props.modelValue, { key: "", value: "" }]);
}

function removeTag(index: number) {
  const updated = [...props.modelValue];
  updated.splice(index, 1);
  emit("update:modelValue", updated);
}

function updateKey(index: number, key: string) {
  const updated = [...props.modelValue];
  updated[index] = { ...updated[index], key };
  emit("update:modelValue", updated);
}

function updateValue(index: number, value: string) {
  const updated = [...props.modelValue];
  updated[index] = { ...updated[index], value };
  emit("update:modelValue", updated);
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-2">
      <span class="text-sm font-medium">Tags</span>
      <TfoButton
        size="sm"
        :disabled="disabled"
        @click="addTag"
      >
        <template #icon-left>
          <Icon icon="carbon:add" />
        </template>
        Add Tag
      </TfoButton>
    </div>
    <div class="space-y-2">
      <div
        v-for="(tag, i) in modelValue"
        :key="i"
        class="flex gap-2 items-center"
      >
        <TfoSelect
          :value="tag.key"
          :disabled="disabled"
          :options="predefinedKeys"
          placeholder="Key"
          filterable
          tag
          style="width: 160px"
          @update:value="(v: string) => updateKey(i, v)"
        />
        <TfoInput
          :value="tag.value"
          :disabled="disabled"
          placeholder="Value"
          style="flex: 1"
          @update:value="(v: string) => updateValue(i, v)"
        />
        <TfoButton
          size="sm"
          :disabled="disabled"
          @click="removeTag(i)"
        >
          <template #icon-left>
            <Icon icon="carbon:close" />
          </template>
        </TfoButton>
      </div>
    </div>
  </div>
</template>
