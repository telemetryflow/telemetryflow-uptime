/**
 * Alert Rules Library
 * Pre-configured alert rule templates for TFO-Uptime:
 * Uptime monitors, SSL/TLS certificates and Status Pages.
 */

// Types & Interfaces
export * from './types';

// Rule Categories
export * from './categories/uptime';
export * from './categories/status-page';

// Utilities
export * from './utils/rule-builder';
export * from './utils/condition-builder';

// Registry
export { AlertRulesRegistry, getRulesByCategory, getAllRules, getRuleById } from './registry';
