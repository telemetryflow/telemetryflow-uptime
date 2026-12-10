<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import TfoCard from '@/platform/components/cards/TfoCard.vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

const { t } = useI18n()

const quickLinks = computed(() => [
  { label: t('home.quickLinks.metrics.label'), desc: t('home.quickLinks.metrics.desc'), icon: 'analytics',  to: '/metrics'    },
  { label: t('home.quickLinks.logs.label'),    desc: t('home.quickLinks.logs.desc'),    icon: 'document',   to: '/logs'       },
  { label: t('home.quickLinks.traces.label'),  desc: t('home.quickLinks.traces.desc'),  icon: 'rule',       to: '/apm'        },
  { label: t('home.quickLinks.dashboards.label'), desc: t('home.quickLinks.dashboards.desc'), icon: 'dashboard', to: '/dashboards' },
])
</script>

<template>
  <TfoCard :title="t('home.quickLinks.title')" icon="link">
    <div class="grid grid--4">
      <RouterLink
        v-for="link in quickLinks"
        :key="link.to"
        :to="link.to"
        style="display:flex;align-items:center;gap:12px;padding:14px;border-radius:var(--radius-sm);border:1px solid var(--border-subtle);text-decoration:none;color:var(--text-primary);transition:border-color 0.15s ease,transform 0.15s ease;"
      >
        <TfoIcon :icon="link.icon" :size="22" style="color:var(--primary);flex-shrink:0" />
        <div style="flex:1;min-width:0">
          <div style="font-weight:500;font-size:0.88rem">{{ link.label }}</div>
          <div class="text-muted" style="font-size:0.74rem;margin-top:2px">{{ link.desc }}</div>
        </div>
        <TfoIcon icon="arrow-right" :size="14" style="color:var(--text-muted)" />
      </RouterLink>
    </div>
  </TfoCard>
</template>
