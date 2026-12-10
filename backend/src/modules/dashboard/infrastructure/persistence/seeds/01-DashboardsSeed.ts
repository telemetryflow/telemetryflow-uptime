import { DataSource } from 'typeorm';
import { Logger } from '@nestjs/common';
import { BaseSeed } from '@/database/shared/BaseSeed';
import { v4 as uuidv4 } from 'uuid';

/**
 * Dashboard Seeds
 * Creates sample dashboards for testing and demonstration
 */
export class DashboardsSeed extends BaseSeed {
  name = "DashboardsSeed";
  moduleName = "dashboard";
  order = 1;

  private readonly seedLogger = new Logger(DashboardsSeed.name);
  private dataSource!: DataSource;

  async run(dataSource: DataSource): Promise<void> {
    this.dataSource = dataSource;
    this.seedLogger.log('Seeding dashboards...');

    // Get default organization (created by IAM seeds)
    const orgResult = await this.dataSource.query(
      `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' LIMIT 1`,
    );

    if (!orgResult.length) {
      this.seedLogger.warn('No default organization found. Skipping dashboard seeds.');
      return;
    }

    const organizationId = orgResult[0].organization_id;

    // Get default user (created by IAM seeds)
    const userResult = await this.dataSource.query(
      `SELECT id FROM users WHERE email = 'superadmin.telemetryflow@telemetryflow.id' LIMIT 1`,
    );

    if (!userResult.length) {
      this.seedLogger.warn('No default user found. Skipping dashboard seeds.');
      return;
    }

    const userId = userResult[0].id;

    // Sample dashboards
    const dashboards = [
      {
        id: uuidv4(),
        organization_id: organizationId,
        name: 'Infrastructure Overview',
        description: 'High-level infrastructure monitoring dashboard',
        layout: JSON.stringify({ type: 'grid', columns: 24 }),
        widgets: JSON.stringify([
          {
            id: 'cpu-usage',
            title: 'CPU Usage',
            type: 'gauge',
            position: { x: 0, y: 0, w: 6, h: 4 },
            queries: [
              {
                dataSource: 'prometheus',
                query: '100 - (avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)',
                refId: 'A',
              },
            ],
          },
          {
            id: 'memory-usage',
            title: 'Memory Usage',
            type: 'gauge',
            position: { x: 6, y: 0, w: 6, h: 4 },
            queries: [
              {
                dataSource: 'prometheus',
                query: '(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100',
                refId: 'A',
              },
            ],
          },
          {
            id: 'disk-usage',
            title: 'Disk Usage',
            type: 'gauge',
            position: { x: 12, y: 0, w: 6, h: 4 },
            queries: [
              {
                dataSource: 'prometheus',
                query: '100 - ((node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100)',
                refId: 'A',
              },
            ],
          },
          {
            id: 'network-io',
            title: 'Network I/O',
            type: 'timeseries',
            position: { x: 0, y: 4, w: 12, h: 6 },
            queries: [
              {
                dataSource: 'prometheus',
                query: 'rate(node_network_receive_bytes_total[5m])',
                refId: 'A',
                legend: 'Receive',
              },
              {
                dataSource: 'prometheus',
                query: 'rate(node_network_transmit_bytes_total[5m])',
                refId: 'B',
                legend: 'Transmit',
              },
            ],
          },
        ]),
        variables: JSON.stringify([
          {
            name: 'instance',
            type: 'QUERY',
            label: 'Instance',
            query: 'label_values(node_cpu_seconds_total, instance)',
          },
        ]),
        time_range: JSON.stringify({ from: 'now-1h', to: 'now' }),
        refresh_interval: 30,
        tags: ['infrastructure', 'overview', 'system'],
        is_public: false,
        is_favorite: true,
        version: 1,
        created_by: userId,
      },
      {
        id: uuidv4(),
        organization_id: organizationId,
        name: 'Application Performance',
        description: 'Application performance metrics and latency monitoring',
        layout: JSON.stringify({ type: 'grid', columns: 24 }),
        widgets: JSON.stringify([
          {
            id: 'request-rate',
            title: 'Request Rate',
            type: 'stat',
            position: { x: 0, y: 0, w: 6, h: 3 },
            queries: [
              {
                dataSource: 'prometheus',
                query: 'sum(rate(http_requests_total[5m]))',
                refId: 'A',
              },
            ],
            options: { unit: 'reqps' },
          },
          {
            id: 'error-rate',
            title: 'Error Rate',
            type: 'stat',
            position: { x: 6, y: 0, w: 6, h: 3 },
            queries: [
              {
                dataSource: 'prometheus',
                query: 'sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) * 100',
                refId: 'A',
              },
            ],
            options: { unit: 'percent' },
          },
          {
            id: 'p99-latency',
            title: 'P99 Latency',
            type: 'stat',
            position: { x: 12, y: 0, w: 6, h: 3 },
            queries: [
              {
                dataSource: 'prometheus',
                query: 'histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m]))',
                refId: 'A',
              },
            ],
            options: { unit: 'duration' },
          },
          {
            id: 'latency-distribution',
            title: 'Latency Distribution',
            type: 'timeseries',
            position: { x: 0, y: 3, w: 24, h: 6 },
            queries: [
              {
                dataSource: 'prometheus',
                query: 'histogram_quantile(0.50, rate(http_request_duration_seconds_bucket[5m]))',
                refId: 'A',
                legend: 'P50',
              },
              {
                dataSource: 'prometheus',
                query: 'histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))',
                refId: 'B',
                legend: 'P95',
              },
              {
                dataSource: 'prometheus',
                query: 'histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m]))',
                refId: 'C',
                legend: 'P99',
              },
            ],
          },
        ]),
        variables: JSON.stringify([
          {
            name: 'service',
            type: 'QUERY',
            label: 'Service',
            query: 'label_values(http_requests_total, service)',
          },
        ]),
        time_range: JSON.stringify({ from: 'now-1h', to: 'now' }),
        refresh_interval: 30,
        tags: ['application', 'performance', 'latency'],
        is_public: false,
        is_favorite: false,
        version: 1,
        created_by: userId,
      },
      {
        id: uuidv4(),
        organization_id: organizationId,
        name: 'Logs Explorer',
        description: 'Log exploration and analysis dashboard',
        layout: JSON.stringify({ type: 'grid', columns: 24 }),
        widgets: JSON.stringify([
          {
            id: 'log-volume',
            title: 'Log Volume',
            type: 'timeseries',
            position: { x: 0, y: 0, w: 24, h: 5 },
            queries: [
              {
                dataSource: 'loki',
                query: 'sum by (level) (rate({service=~".+"} | json [5m]))',
                refId: 'A',
              },
            ],
          },
          {
            id: 'logs-stream',
            title: 'Log Stream',
            type: 'logs',
            position: { x: 0, y: 5, w: 24, h: 10 },
            queries: [
              {
                dataSource: 'loki',
                query: '{service="$service"} |= "$search"',
                refId: 'A',
              },
            ],
          },
        ]),
        variables: JSON.stringify([
          {
            name: 'service',
            type: 'QUERY',
            label: 'Service',
            query: 'label_values({job=~".+"}, service)',
          },
          {
            name: 'search',
            type: 'TEXTBOX',
            label: 'Search',
            defaultValue: '',
          },
        ]),
        time_range: JSON.stringify({ from: 'now-1h', to: 'now' }),
        refresh_interval: 30,
        tags: ['logs', 'explorer', 'loki'],
        is_public: false,
        is_favorite: false,
        version: 1,
        created_by: userId,
      },
    ];

    for (const dashboard of dashboards) {
      // Check if already exists
      const exists = await this.dataSource.query(
        `SELECT id FROM dashboards WHERE organization_id = $1 AND name = $2`,
        [dashboard.organization_id, dashboard.name],
      );

      if (exists.length > 0) {
        this.seedLogger.debug(`Dashboard "${dashboard.name}" already exists, skipping`);
        continue;
      }

      await this.dataSource.query(
        `INSERT INTO dashboards (
          id, organization_id, name, description, layout, widgets, variables,
          time_range, refresh_interval, tags, is_public, is_favorite,
          version, created_by, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW())`,
        [
          dashboard.id,
          dashboard.organization_id,
          dashboard.name,
          dashboard.description,
          dashboard.layout,
          dashboard.widgets,
          dashboard.variables,
          dashboard.time_range,
          dashboard.refresh_interval,
          dashboard.tags,
          dashboard.is_public,
          dashboard.is_favorite,
          dashboard.version,
          dashboard.created_by,
        ],
      );

      this.seedLogger.log(`Created dashboard: ${dashboard.name}`);
    }

    this.seedLogger.log('Dashboard seeding completed');
  }
}
