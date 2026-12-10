<script setup lang="ts">
import { TfoKeyValueGrid } from "@/platform";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";

interface Props {
  items: KeyValueItem[];
}
defineProps<Props>();
</script>

<template>
  <TfoKeyValueGrid :items="items" :columns="3" />
</template>
