import { validateWorkflowDocument } from './schema.js';
import type { ImportedSkill, Scope, SkillRegistry, WorkflowDocument, WorkflowNode } from './types.js';

export function validateWorkflowGraph(workflow: WorkflowDocument): string[] {
  const errors = validateWorkflowDocument(workflow);
  const nodeById = new Map<string, WorkflowNode>();

  for (const node of workflow.nodes) {
    if (nodeById.has(node.id)) errors.push(`duplicate node id: ${node.id}`);
    nodeById.set(node.id, node);
  }

  const edgePairs = new Set<string>();
  const adjacency = new Map<string, string[]>();

  for (const edge of workflow.edges) {
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);

    if (!from) errors.push(`edge ${edge.id} references unknown node: ${edge.from}`);
    if (!to) errors.push(`edge ${edge.id} references unknown node: ${edge.to}`);
    if (!from || !to) continue;

    if (from.layer === to.layer) errors.push(`edge ${edge.id} cannot connect nodes in the same layer`);
    if (to.layer < from.layer) errors.push(`edge ${edge.id} is a backward edge`);
    if (to.layer === from.layer || to.layer < from.layer) {
      // Keep cycle detection too, but this message is more actionable for layered graphs.
    }

    const pair = `${edge.from}->${edge.to}`;
    if (edgePairs.has(pair)) errors.push(`duplicate edge from ${edge.from} to ${edge.to}`);
    edgePairs.add(pair);

    const next = adjacency.get(edge.from) ?? [];
    next.push(edge.to);
    adjacency.set(edge.from, next);
  }

  if (hasCycle(adjacency)) errors.push('workflow graph contains a cycle');

  return errors;
}

export function deriveWorkflowScope(workflow: WorkflowDocument, registry: SkillRegistry): Scope {
  const skillById = new Map<string, ImportedSkill>(registry.skills.map((skill) => [skill.id, skill]));
  for (const node of workflow.nodes) {
    if (skillById.get(node.skillRef)?.scope === 'project') return 'project';
  }
  return 'global';
}

export function validateWorkflowResourceScope(workflow: WorkflowDocument, registry: SkillRegistry): string[] {
  const effectiveScope = deriveWorkflowScope(workflow, registry);
  if (workflow.scope === 'global' && effectiveScope === 'project') {
    return ['workflow contains project-scoped resources and must be generated as project scope'];
  }
  return [];
}

function hasCycle(adjacency: Map<string, string[]>): boolean {
  const visiting = new Set<string>();
  const visited = new Set<string>();

  function visit(node: string): boolean {
    if (visiting.has(node)) return true;
    if (visited.has(node)) return false;

    visiting.add(node);
    for (const next of adjacency.get(node) ?? []) {
      if (visit(next)) return true;
    }
    visiting.delete(node);
    visited.add(node);
    return false;
  }

  for (const node of adjacency.keys()) {
    if (visit(node)) return true;
  }
  return false;
}
