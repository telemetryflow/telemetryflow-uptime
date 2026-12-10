<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import {
  NDropdown,
  NModal,
  NCard,
  NSpace,
  NInput,
  NSelect,
  useMessage,
  useDialog,
} from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";

const props = defineProps<{
  selectedIds: string[];
}>();

const emit = defineEmits<{
  bulkAction: [action: string, payload: Record<string, unknown>];
}>();

const message = useMessage();

const options = computed(() => [
  {
    label: "Set Tags",
    key: "update_tags",
    disabled: props.selectedIds.length === 0,
  },
  {
    label: "Set Status",
    key: "update_status",
    disabled: props.selectedIds.length === 0,
  },
  {
    label: "Set Maintenance",
    key: "set_maintenance",
    disabled: props.selectedIds.length === 0,
  },
  { type: "divider" },
  {
    label: "Delete Selected",
    key: "delete",
    disabled: props.selectedIds.length === 0,
  },
]);

function handleSelect(key: string) {
  if (props.selectedIds.length === 0) {
    message.warning("No instances selected");
    return;
  }
  emit("bulkAction", key, { instanceIds: props.selectedIds });
}
</script>

<template>
  <NDropdown
    :options="options"
    @select="handleSelect"
  >
    <TfoButton :disabled="selectedIds.length === 0">
      <template #icon>
        <Icon icon="carbon:overflow-menu-horizontal" />
      </template>
      Bulk Actions ({{ selectedIds.length }})
    </TfoButton>
  </NDropdown>
</template>
