#!/usr/bin/env ts-node
/**
 * Test Plugin Manager
 *
 * Simple script to test the plugin manager discovery and dependency resolution
 */

import { ModuleScannerService } from './src/core/plugin-manager/services/module-scanner.service';
import { DependencyResolverService } from './src/core/plugin-manager/services/dependency-resolver.service';

async function testPluginManager() {
  console.log('');
  console.log('╔═══════════════════════════════════════════════════════╗');
  console.log('║     🧩 Testing LEGO Builder - Plugin Manager          ║');
  console.log('╚═══════════════════════════════════════════════════════╝');
  console.log('');

  try {
    // Create services
    const scanner = new ModuleScannerService();
    const resolver = new DependencyResolverService();

    // Scan for modules
    const modules = await scanner.scanModules();

    console.log('');
    console.log('🔍 Dependency Resolution:');
    console.log('');

    // Validate dependencies
    const isValid = resolver.validateDependencies(modules);

    if (!isValid) {
      console.error('❌ Dependency validation failed');
      process.exit(1);
    }

    // Check for circular dependencies
    const hasCircular = resolver.hasCircularDependencies(modules);

    if (hasCircular) {
      console.error('❌ Circular dependencies detected');
      process.exit(1);
    }

    // Sort by dependencies
    const sorted = resolver.sortByDependencies(modules);

    console.log('');
    console.log('📊 Summary:');
    console.log(`   Total Modules: ${modules.length}`);
    console.log(`   Mandatory: ${modules.filter(m => m.type === 'mandatory').length}`);
    console.log(`   Optional: ${modules.filter(m => m.type === 'optional').length}`);
    console.log('');
    console.log('✅ Plugin Manager test completed successfully!');
    console.log('');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run the test
testPluginManager();
