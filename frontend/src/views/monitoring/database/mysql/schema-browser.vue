<script setup lang="ts">
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { NEmpty } from "naive-ui";

const { t } = useI18n();
const route = useRoute();
const instanceId = computed(() => route.params.id as string);
</script>

<template>
  <div class="schema-browser">
    <TfoPageHeader
      :title="t('monitoring.database.mysql.schemaPage.title')"
      :subtitle="t('monitoring.database.mysql.schemaPage.subtitle')"
      icon="carbon:document"
    />
    <TfoCard>
      <n-empty
        :description="t('monitoring.database.mysql.schema.empty')"
      />
    </TfoCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/schema-browser.scss"></style>
