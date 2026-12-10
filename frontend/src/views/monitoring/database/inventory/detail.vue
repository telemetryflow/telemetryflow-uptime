<script setup lang="ts">
// Database Inventory Detail — thin orchestrator.
// All state/data logic lives in useInventoryDetail; each visual section is
// split into self-contained components under ./components/.
import { useI18n } from 'vue-i18n';
import { NTabs, NTabPane } from 'naive-ui';
import { TfoPageHeader, TfoIcon, TfoSpinner } from '@/platform';
import { IntegrationGuideSection } from '@/components/db-monitoring';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import MultiSourceReplicationSection from '@/views/monitoring/database/mysql/components/MultiSourceReplicationSection.vue';
import UserStatsTable from '@/views/monitoring/database/mysql/components/UserStatsTable.vue';
import { useInventoryDetail } from './useInventoryDetail';
import InventoryDetailHeader from './components/InventoryDetailHeader.vue';
import InventoryDetailOverviewTab from './components/InventoryDetailOverviewTab.vue';
import InventoryDetailConnectionTab from './components/InventoryDetailConnectionTab.vue';
import InventoryDetailCollectionTab from './components/InventoryDetailCollectionTab.vue';
import InventoryDetailTagsTab from './components/InventoryDetailTagsTab.vue';
import InventoryDetailRulesTab from './components/InventoryDetailRulesTab.vue';
import InventoryDetailActivityTab from './components/InventoryDetailActivityTab.vue';

const {
  router,
  store,
  instanceId,
  instance,
  isMariaDB,
  activeTab,
  refreshKey,
  testing,
  testResult,
  editingConnection,
  savingConnection,
  connectionForm,
  editingCollection,
  savingCollection,
  collectionForm,
  tags,
  ruleColumns,
  testConnection,
  deleteInstance,
  saveConnection,
  saveCollection,
} = useInventoryDetail();

const { t } = useI18n();

function goBack() {
  router.push('/db-monitoring/inventory');
}
</script>

<template>
  <div class="dbm-page">
    <TfoPageHeader
      :title="t('monitoring.database.inventory.detailPage.title')"
      :subtitle="t('monitoring.database.inventory.detailPage.subtitle')"
      icon="carbon:data-base"
    />

    <TfoSpinner
      v-if="store.loadingDetail"
      size="large"
      class="loading-spin"
    />

    <template v-else-if="instance">
      <InventoryDetailHeader
        :instance="instance"
        :testing="testing"
        @back="goBack"
        @test="testConnection"
        @delete="deleteInstance"
      />

      <NTabs
        v-model:value="activeTab"
        type="segment"
        class="detail-tabs"
        size="medium"
        animated
      >
        <NTabPane name="overview">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:information"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.shared.tabs.overview') }}</span>
            </div>
          </template>
          <InventoryDetailOverviewTab :instance="instance" />
        </NTabPane>

        <NTabPane name="metrics">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:chart-line"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.shared.tabs.metrics') }}</span>
            </div>
          </template>
          <DbMetricsRenderer
            :instance-id="instanceId"
            :db-type="instance.type"
          />
        </NTabPane>

        <NTabPane name="integration">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:user-role"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.inventory.tabSetupGuide') }}</span>
            </div>
          </template>
          <IntegrationGuideSection :instance="instance" />
        </NTabPane>

        <NTabPane name="connection">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:connect"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.inventory.stepConnection') }}</span>
            </div>
          </template>
          <InventoryDetailConnectionTab
            :instance="instance"
            :connection-form="connectionForm"
            :editing="editingConnection"
            :saving="savingConnection"
            :test-result="testResult"
            @update:connection-form="connectionForm = $event"
            @edit="editingConnection = true"
            @cancel="editingConnection = false"
            @save="saveConnection"
          />
        </NTabPane>

        <NTabPane name="collection">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:settings-adjust"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.inventory.tabCollection') }}</span>
            </div>
          </template>
          <InventoryDetailCollectionTab
            :collection-form="collectionForm"
            :editing="editingCollection"
            :saving="savingCollection"
            @update:collection-form="collectionForm = $event"
            @edit="editingCollection = true"
            @cancel="editingCollection = false"
            @save="saveCollection"
          />
        </NTabPane>

        <NTabPane name="tags">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:tag"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.inventory.colTags') }}</span>
            </div>
          </template>
          <InventoryDetailTagsTab
            :tags="tags"
            @update:tags="tags = $event"
          />
        </NTabPane>

        <NTabPane name="rules">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:rule"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.inventory.tabRules') }}</span>
            </div>
          </template>
          <InventoryDetailRulesTab
            :instance="instance"
            :rule-columns="ruleColumns"
          />
        </NTabPane>

        <NTabPane
          v-if="isMariaDB"
          name="replication"
        >
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:replicate"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.shared.tabs.replication') }}</span>
            </div>
          </template>
          <MultiSourceReplicationSection
            :instance-id="instanceId"
            :refresh-key="refreshKey"
          />
        </NTabPane>

        <NTabPane
          v-if="isMariaDB"
          name="user-stats"
        >
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:user-multiple"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.inventory.tabUserStats') }}</span>
            </div>
          </template>
          <UserStatsTable
            :instance-id="instanceId"
            :refresh-key="refreshKey"
          />
        </NTabPane>

        <NTabPane name="activity">
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                icon="carbon:list"
                class="tab-icon"
              />
              <span>{{ t('monitoring.database.inventory.tabActivity') }}</span>
            </div>
          </template>
          <InventoryDetailActivityTab />
        </NTabPane>
      </NTabs>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/inventory/detail.scss"></style>
