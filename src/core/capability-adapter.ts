import type { CapabilityResource } from './types.js';

export interface DiscoveryContext {
  homeDir: string;
  projectDir: string;
  enabledAdapters: string[];
  cliAllowlist: string[];
  includeUserHomeSources: boolean;
}

export interface CapabilityAdapter {
  id: string;
  discover(context: DiscoveryContext): Promise<CapabilityResource[]>;
}
