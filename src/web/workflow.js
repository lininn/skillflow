export function resolveWorkflowScope(nodes, registry, selectedScope) {
  const derivedScope = deriveWorkflowScope(nodes, registry);
  return selectedScope === 'global' && derivedScope === 'global' ? 'global' : 'project';
}

export function deriveWorkflowScope(nodes, registry) {
  return nodes.some((node) => registry.skills.find((skill) => skill.id === node.skillRef)?.scope === 'project')
    ? 'project'
    : 'global';
}

export function isResourceCompatible(skill, targetTool) {
  return skill.tool === targetTool || skill.tool === 'manual';
}

export function shouldForceManualEdge(from, to, registry, targetTool) {
  const fromSkill = registry.skills.find((skill) => skill.id === from.skillRef);
  const toSkill = registry.skills.find((skill) => skill.id === to.skillRef);
  return Boolean(fromSkill && toSkill && (!isResourceCompatible(fromSkill, targetTool) || !isResourceCompatible(toSkill, targetTool)));
}
