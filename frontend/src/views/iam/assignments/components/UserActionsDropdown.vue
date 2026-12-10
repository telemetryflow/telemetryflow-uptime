<script setup lang="ts">
import { h } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NButton, NDropdown } from "naive-ui";
import type { DropdownOption } from "naive-ui";
import type { User } from "@/types";

interface Props {
  user: User;
}

const props = defineProps<Props>();
const emit = defineEmits(["manageRoles", "viewDetails", "edit", "delete"]);

const { t } = useI18n();

const options: DropdownOption[] = [
  {
    label: t("iam.assignments.actions.manageRoles"),
    key: "manage",
    icon: () => h(TfoIcon, { icon: "user-role", width: 16, height: 16 }),
  },
  {
    label: t("iam.assignments.actions.viewDetails"),
    key: "view",
    icon: () => h(TfoIcon, { icon: "magnify", width: 16, height: 16 }),
  },
  {
    label: t("iam.assignments.actions.edit"),
    key: "edit",
    icon: () => h(TfoIcon, { icon: "edit", width: 16, height: 16 }),
  },
  { type: "divider", key: "d1" },
  {
    label: t("iam.assignments.actions.delete"),
    key: "delete",
    icon: () => h(TfoIcon, { icon: "trash-can", width: 16, height: 16 }),
    props: { class: "delete-action" },
  },
];

function handleActionSelect(key: string) {
  switch (key) {
    case "manage":
      emit("manageRoles", props.user);
      break;
    case "view":
      emit("viewDetails", props.user);
      break;
    case "edit":
      emit("edit", props.user);
      break;
    case "delete":
      emit("delete", props.user);
      break;
  }
}
</script>

<template>
  <n-dropdown
    :options="options"
    trigger="click"
    @select="handleActionSelect"
  >
    <n-button
      size="small"
      quaternary
    >
      <template #icon>
        <TfoIcon
          icon="overflow-menu-vertical"
          :width="16"
          :height="16"
        />
      </template>
    </n-button>
  </n-dropdown>
</template>
