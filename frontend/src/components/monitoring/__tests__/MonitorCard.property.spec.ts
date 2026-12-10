/**
 * Property-Based Tests for MonitorCard Component
 * Feature: frontend-backend-uptime-monitoring-integration
 * 
 * Property 2: Monitor Display Completeness
 * **Validates: Requirements 1.2, 2.2, 2.4, 6.1**
 * 
 * For any monitor displayed in the list or detail view, the rendered output should
 * contain all required fields: name, URL, type, current status, last check time, and
 * for detail views additionally interval, timeout, active status, and tags (if present).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import { mount } from '@vue/test-utils';
import MonitorCard from '../MonitorCard.vue';
import type { Monitor, MonitorType, MonitorStatus } from '@/types/uptime';
import { createPinia, setActivePinia } from 'pinia';

describe('MonitorCard Component - Property Tests', () => {
  beforeEach(() => {
    // Create a fresh Pinia instance for each test
    setActivePinia(createPinia());
  });

  /**
   * Property 2: Monitor Display Completeness
   * **Validates: Requirements 1.2, 2.2, 2.4, 6.1**
   */
  describe('Property 2: Monitor Display Completeness', () => {
    it('should display all required fields for any monitor', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            id: fc.uuid(),
            name: fc.string({ minLength: 1, maxLength: 255 }).filter(s => s.trim().length > 0),
            url: fc.webUrl(),
            type: fc.constantFrom<MonitorType>(
              'http',
              'https',
              'tcp',
              'ping',
              'dns',
              'udp',
              'smtp',
              'pop3',
              'imap',
              'keyword',
              'json_query',
              'grpc',
              'docker',
              'postgres',
              'mysql',
              'mongodb',
              'redis',
              'kafka',
              'rabbitmq',
              'mqtt',
              'websocket',
              'ssl_certificate',
              'game_server',
              'custom'
            ),
            status: fc.constantFrom<MonitorStatus>(
              'up',
              'down',
              'degraded',
              'paused',
              'pending',
              'unknown'
            ),
            interval: fc.integer({ min: 10, max: 3600 }),
            timeout: fc.integer({ min: 5, max: 300 }),
            retries: fc.integer({ min: 0, max: 5 }),
            isActive: fc.boolean(),
            isPaused: fc.boolean(),
            lastCheckAt: fc.option(fc.integer({ min: Date.now() - 86400000, max: Date.now() })),
            consecutiveDownCount: fc.integer({ min: 0, max: 100 }),
            consecutiveUpCount: fc.integer({ min: 0, max: 1000 }),
            heartbeats: fc.constant([]),
            tags: fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 }),
            organizationId: fc.uuid(),
            createdAt: fc.integer({ min: Date.now() - 86400000 * 365, max: Date.now() }),
            updatedAt: fc.integer({ min: Date.now() - 86400000 * 30, max: Date.now() }),
          }),
          async (monitor: Partial<Monitor>) => {
            const wrapper = mount(MonitorCard, {
              props: {
                monitor: monitor as Monitor,
                showStats: false,
              },
            });

            const text = wrapper.text();

            // Verify all required fields are displayed (note: component may trim whitespace)
            const trimmedName = monitor.name?.trim() || '';
            if (trimmedName) {
              expect(text).toContain(trimmedName);
            }
            expect(text).toContain(monitor.url);

            // Verify status is displayed (check for status label)
            const statusBadge = wrapper.find('.status-badge');
            expect(statusBadge.exists()).toBe(true);

            // Verify type icon is displayed
            const typeIcon = wrapper.find('.monitor-type-icon');
            expect(typeIcon.exists()).toBe(true);

            // Verify last check time is displayed
            const lastCheck = wrapper.find('.last-check');
            expect(lastCheck.exists()).toBe(true);
            if (monitor.lastCheckAt) {
              expect(lastCheck.text()).toContain('Last check:');
            } else {
              expect(lastCheck.text()).toContain('Never checked');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should display monitor name and URL for any valid monitor', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.string({ minLength: 1, maxLength: 255 }).filter(s => s.trim().length > 0),
          fc.webUrl(),
          fc.constantFrom<MonitorType>('http', 'https', 'tcp', 'ping', 'dns'),
          fc.constantFrom<MonitorStatus>('up', 'down', 'degraded', 'paused', 'pending'),
          async (id, name, url, type, status) => {
            const monitor: Monitor = {
              id,
              name,
              url,
              type,
              status,
              interval: 60,
              timeout: 30,
              retries: 3,
              isActive: true,
              isPaused: false,
              consecutiveDownCount: 0,
              consecutiveUpCount: 0,
              heartbeats: [],
              tags: [],
              organizationId: 'org-123',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };

            const wrapper = mount(MonitorCard, {
              props: { monitor, showStats: false },
            });

            // Verify name is displayed (component may trim whitespace)
            const nameElement = wrapper.find('.monitor-name');
            expect(nameElement.exists()).toBe(true);
            expect(nameElement.text()).toBe(name.trim());

            // Verify URL is displayed
            const urlElement = wrapper.find('.monitor-url');
            expect(urlElement.exists()).toBe(true);
            expect(urlElement.text()).toBe(url);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should display correct status badge for any monitor status', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom<MonitorStatus>('up', 'down', 'degraded', 'paused', 'pending', 'unknown'),
          async (status) => {
            const monitor: Monitor = {
              id: 'test-id',
              name: 'Test Monitor',
              url: 'https://example.com',
              type: 'https',
              status,
              interval: 60,
              timeout: 30,
              retries: 3,
              isActive: true,
              isPaused: false,
              consecutiveDownCount: 0,
              consecutiveUpCount: 0,
              heartbeats: [],
              tags: [],
              organizationId: 'org-123',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };

            const wrapper = mount(MonitorCard, {
              props: { monitor, showStats: false },
            });

            // Verify status badge exists and has correct class
            const statusBadge = wrapper.find('.status-badge');
            expect(statusBadge.exists()).toBe(true);
            expect(statusBadge.classes()).toContain(`status-${status}`);

            // Verify card has status class
            const card = wrapper.find('.monitor-card');
            expect(card.classes()).toContain(`status-${status}`);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should display type icon for any monitor type', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom<MonitorType>(
            'http',
            'https',
            'tcp',
            'ping',
            'dns',
            'udp',
            'smtp',
            'pop3',
            'imap',
            'keyword',
            'json_query',
            'grpc',
            'docker',
            'postgres',
            'mysql',
            'mongodb',
            'redis',
            'kafka',
            'rabbitmq',
            'mqtt',
            'websocket',
            'ssl_certificate',
            'game_server',
            'custom'
          ),
          async (type) => {
            const monitor: Monitor = {
              id: 'test-id',
              name: 'Test Monitor',
              url: 'https://example.com',
              type,
              status: 'up',
              interval: 60,
              timeout: 30,
              retries: 3,
              isActive: true,
              isPaused: false,
              consecutiveDownCount: 0,
              consecutiveUpCount: 0,
              heartbeats: [],
              tags: [],
              organizationId: 'org-123',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };

            const wrapper = mount(MonitorCard, {
              props: { monitor, showStats: false },
            });

            // Verify type icon exists
            const typeIcon = wrapper.find('.monitor-type-icon');
            expect(typeIcon.exists()).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should conditionally display stats when showStats is true and stats exist', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.boolean(),
          fc.option(
            fc.record({
              uptime24h: fc.float({ min: 0, max: 100, noNaN: true }),
              uptime7d: fc.float({ min: 0, max: 100, noNaN: true }),
              uptime30d: fc.float({ min: 0, max: 100, noNaN: true }),
              uptime90d: fc.float({ min: 0, max: 100, noNaN: true }),
              avgResponseTime24h: fc.integer({ min: 1, max: 10000 }),
            })
          ),
          async (showStats, uptimeStats) => {
            const monitor: Monitor = {
              id: 'test-id',
              name: 'Test Monitor',
              url: 'https://example.com',
              type: 'https',
              status: 'up',
              interval: 60,
              timeout: 30,
              retries: 3,
              isActive: true,
              isPaused: false,
              uptimeStats: uptimeStats || undefined,
              consecutiveDownCount: 0,
              consecutiveUpCount: 0,
              heartbeats: [],
              tags: [],
              organizationId: 'org-123',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };

            const wrapper = mount(MonitorCard, {
              props: { monitor, showStats },
            });

            const statsSection = wrapper.find('.monitor-stats');

            // Stats should only be displayed when showStats is true AND stats exist
            if (showStats && uptimeStats) {
              expect(statsSection.exists()).toBe(true);
              expect(statsSection.text()).toContain('24h Uptime');
              expect(statsSection.text()).toContain('Avg Response');
            } else {
              expect(statsSection.exists()).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should emit click event with monitorId when card is clicked', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          async (monitorId) => {
            const monitor: Monitor = {
              id: monitorId,
              name: 'Test Monitor',
              url: 'https://example.com',
              type: 'https',
              status: 'up',
              interval: 60,
              timeout: 30,
              retries: 3,
              isActive: true,
              isPaused: false,
              consecutiveDownCount: 0,
              consecutiveUpCount: 0,
              heartbeats: [],
              tags: [],
              organizationId: 'org-123',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };

            const wrapper = mount(MonitorCard, {
              props: { monitor, showStats: false },
            });

            // Click the card
            await wrapper.find('.monitor-card').trigger('click');

            // Verify click event was emitted with correct monitorId
            expect(wrapper.emitted('click')).toBeTruthy();
            expect(wrapper.emitted('click')?.[0]).toEqual([monitorId]);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle monitors with no lastCheckAt gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            id: fc.uuid(),
            name: fc.string({ minLength: 1, maxLength: 255 }),
            url: fc.webUrl(),
            type: fc.constantFrom<MonitorType>('http', 'https', 'tcp'),
            status: fc.constantFrom<MonitorStatus>('pending', 'paused'),
          }),
          async (monitorData) => {
            const monitor: Monitor = {
              ...monitorData,
              interval: 60,
              timeout: 30,
              retries: 3,
              isActive: true,
              isPaused: false,
              lastCheckAt: undefined, // No last check
              consecutiveDownCount: 0,
              consecutiveUpCount: 0,
              heartbeats: [],
              tags: [],
              organizationId: 'org-123',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };

            const wrapper = mount(MonitorCard, {
              props: { monitor, showStats: false },
            });

            // Verify "Never checked" is displayed
            const lastCheck = wrapper.find('.last-check');
            expect(lastCheck.exists()).toBe(true);
            expect(lastCheck.text()).toContain('Never checked');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should apply correct status-based CSS classes for any status', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom<MonitorStatus>('up', 'down', 'degraded', 'paused', 'pending', 'unknown'),
          async (status) => {
            const monitor: Monitor = {
              id: 'test-id',
              name: 'Test Monitor',
              url: 'https://example.com',
              type: 'https',
              status,
              interval: 60,
              timeout: 30,
              retries: 3,
              isActive: true,
              isPaused: status === 'paused',
              consecutiveDownCount: 0,
              consecutiveUpCount: 0,
              heartbeats: [],
              tags: [],
              organizationId: 'org-123',
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };

            const wrapper = mount(MonitorCard, {
              props: { monitor, showStats: false },
            });

            const card = wrapper.find('.monitor-card');

            // Verify card has status class
            expect(card.classes()).toContain(`status-${status}`);

            // Verify status badge has correct class
            const statusBadge = wrapper.find('.status-badge');
            expect(statusBadge.classes()).toContain(`status-${status}`);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
