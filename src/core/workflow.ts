import type { Scope, ToolName, WorkflowDocument, WorkflowEdge, WorkflowNode } from './types.js';

export interface CreateWorkflowOptions {
  name: string;
  displayName: string;
  description?: string;
  scope: Scope;
  targetTools: ToolName[];
  defaultEntry?: string[];
}

export function createWorkflow(options: CreateWorkflowOptions): WorkflowDocument {
  return {
    schemaVersion: 1,
    name: options.name,
    displayName: options.displayName,
    description: options.description ?? '',
    scope: options.scope,
    targetTools: options.targetTools,
    entry: {
      default: options.defaultEntry ?? [],
      allowExplicitNode: true,
    },
    nodes: [],
    edges: [],
  };
}

export function addNode(workflow: WorkflowDocument, node: WorkflowNode): WorkflowDocument {
  return { ...workflow, nodes: [...workflow.nodes, node] };
}

export function addEdge(workflow: WorkflowDocument, edge: WorkflowEdge): WorkflowDocument {
  return { ...workflow, edges: [...workflow.edges, edge] };
}
