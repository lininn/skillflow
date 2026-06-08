import type { CapabilityAdapter, DiscoveryContext } from './capability-adapter.js';
import type { CapabilityConfidence, CapabilityRegistry, CapabilityResource } from './types.js';

const confidenceRank: Record<CapabilityConfidence, number> = {
  high: 6,
  source: 5,
  docs: 4,
  manual: 3,
  'cli-help': 2,
  low: 1,
};

export async function discoverCapabilityResources(context: DiscoveryContext, adapters: CapabilityAdapter[]): Promise<CapabilityRegistry> {
  const enabled = new Set(context.enabledAdapters);
  const resources = (await Promise.all(
    adapters
      .filter((adapter) => enabled.has(adapter.id))
      .map((adapter) => adapter.discover(context)),
  )).flat();

  return { schemaVersion: 2, resources: dedupeCapabilityResources(resources) };
}

export function dedupeCapabilityResources(resources: CapabilityResource[]): CapabilityResource[] {
  const byId = new Map<string, CapabilityResource>();
  for (const resource of resources) {
    const existing = byId.get(resource.id);
    if (!existing || compareResourcePriority(resource, existing) > 0) {
      byId.set(resource.id, resource);
    }
  }
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
}

function compareResourcePriority(a: CapabilityResource, b: CapabilityResource): number {
  if (a.source.precedence !== b.source.precedence) return a.source.precedence - b.source.precedence;
  return confidenceRank[a.confidence] - confidenceRank[b.confidence];
}
