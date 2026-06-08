import type { CapabilityRegistry, CapabilityResource, WorkflowDocument, WorkflowNode } from './types.js';

export function renderWorkflowRuntime(workflow: WorkflowDocument, registry: CapabilityRegistry): string {
  const resourceById = new Map<string, CapabilityResource>(registry.resources.map((resource) => [resource.id, resource]));
  const nodeLines = workflow.nodes.map((node) => renderNode(node, resourceById)).join('\n');

  return `# ${workflow.displayName} Runtime

## Capability Execution Rules

- assistant-command entrypoints are instructions for assistant slash-command surfaces.
- cli entrypoints are command templates and not automatic permission.
- manual entrypoints stop and require a result matching expectedResult.
- workflow edge mode owns next-step selection.

## Nodes

${nodeLines}
`;
}

function renderNode(node: WorkflowNode, resourceById: Map<string, CapabilityResource>): string {
  const resource = node.resourceRef ? resourceById.get(node.resourceRef) : undefined;
  if (!resource) return `- ${node.id}: missing capability ${node.resourceRef ?? '(none)'}`;
  const entrypoint = resource.entrypoints.find((candidate) => candidate.id === node.entrypointRef) ?? resource.entrypoints[0];
  return `- ${node.id}: ${resource.id} / ${entrypoint.id} (${entrypoint.kind}, ${resource.policy.automation}, ${resource.policy.sideEffect})`;
}
