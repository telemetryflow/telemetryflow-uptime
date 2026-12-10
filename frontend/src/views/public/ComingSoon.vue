<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

const route = useRoute();
const router = useRouter();

const featureLabels: Record<string, { label: string; icon: string; description: string }> = {
  notebook:         { label: 'Notebook',            icon: 'carbon:document',              description: 'Collaborative observability notebooks for sharing analysis and runbooks.' },
  incidents:        { label: 'Incidents',            icon: 'carbon:warning',               description: 'Unified incident management with automated detection, escalation, and post-mortem workflows.' },
  events:           { label: 'Events',               icon: 'carbon:list',                  description: 'Centralised event feed correlating changes, deployments, and anomalies across your stack.' },
  rum:              { label: 'Real User Monitoring',  icon: 'carbon:screen',                description: 'Frontend performance monitoring with session replay, Core Web Vitals, and user journey tracking.' },
  'ux-monitoring':  { label: 'UX Monitoring',         icon: 'carbon:screen',                description: 'End-to-end user experience monitoring across web and mobile surfaces.' },
  'ai-observability': { label: 'AI Observability',   icon: 'carbon:machine-learning-model', description: 'Model performance tracking, token cost analysis, and LLM pipeline observability.' },
  'ai-agents':      { label: 'AI Agents',            icon: 'carbon:bot',                   description: 'Monitor and trace autonomous AI agent pipelines, tool calls, and decision trees.' },
  firewall:         { label: 'Network Firewall',      icon: 'carbon:locked',                description: 'Firewall rule analytics, threat feed integration, and traffic policy visualisation.' },
  vpn:              { label: 'VPN Monitoring',         icon: 'carbon:connect',               description: 'VPN tunnel health, latency, and throughput observability.' },
  dns:              { label: 'DNS Monitoring',          icon: 'carbon:earth',                 description: 'DNS resolution latency, query analytics, and NXDOMAIN tracking.' },
  'traffic-analysis': { label: 'Traffic Analysis',   icon: 'carbon:chart-network',         description: 'Deep packet inspection, protocol analysis, and bandwidth trending.' },
  // Kubernetes capabilities — nav enabled, page not yet built.
  'hpa-vpa':             { label: 'HPA / VPA',           icon: 'carbon:meter',     description: 'Horizontal and Vertical Pod Autoscaler analytics — scaling recommendations, throttle events, and resource request vs. limit utilisation.' },
  'cluster-events':      { label: 'Cluster Events',      icon: 'carbon:list',      description: 'Kubernetes cluster event stream — watch namespace/pod/node lifecycle, warnings, and normal events across all clusters.' },
  'resource-topology':   { label: 'Resource Topology',   icon: 'carbon:node',      description: 'Visualise cluster resource allocation across nodes, pods, and workloads — spot hot spots and stranded capacity.' },
  'service-traffic-map': { label: 'Service Traffic Map', icon: 'carbon:network-3', description: 'East-west service-to-service traffic map built from live trace and flow data — latency, error rate, and request volume per edge.' },
  'network-policy':      { label: 'Network Policy',      icon: 'carbon:locked',    description: 'Kubernetes NetworkPolicy visualisation and impact analysis — simulate rule changes before applying them.' },
  'helm-releases':       { label: 'Helm Releases',       icon: 'carbon:cube',      description: 'Track Helm release history, values diff, and rollout status across namespaces and clusters.' },
};

const feature = computed(() => String(route.params.feature ?? ''));
const meta = computed(() => featureLabels[feature.value] ?? {
  label: feature.value.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
  icon: 'carbon:time',
  description: 'This capability is planned for an upcoming TelemetryFlow release.',
});
</script>

<template>
  <div class="coming-soon-page">
    <div class="coming-soon-card">
      <div class="coming-soon-icon-wrap">
        <TfoIcon :icon="meta.icon" :size="48" class="coming-soon-feature-icon" />
      </div>

      <n-tag type="warning" size="small" :bordered="false" class="coming-soon-badge">
        Coming Soon
      </n-tag>

      <h1 class="coming-soon-title">{{ meta.label }}</h1>
      <p class="coming-soon-description">{{ meta.description }}</p>

      <p class="coming-soon-planned">
        <TfoIcon icon="carbon:roadmap" :size="14" />
        Planned for TelemetryFlow v2.x
      </p>

      <n-button quaternary @click="router.back()">
        <template #icon>
          <TfoIcon icon="carbon:arrow-left" :size="16" />
        </template>
        Go back
      </n-button>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/public/ComingSoon.scss"></style>
