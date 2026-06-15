import { escapeHtml, shortPath } from './utils.js';

export function renderSkillsTable(tableEl, skills, filters, onAliasChange) {
  const visibleSkills = skills.filter((skill) => {
    const toolMatch = filters.tool === 'all' || skill.tool === filters.tool;
    const scopeMatch = filters.scope === 'all' || skill.scope === filters.scope;
    return toolMatch && scopeMatch;
  });

  if (!visibleSkills.length) {
    tableEl.innerHTML = '<tr><td colspan="6" class="empty"><strong>还没有导入资源</strong><br><span>先从工作台扫描已知目录，或选择文件夹导入。</span></td></tr>';
    return;
  }

  tableEl.innerHTML = visibleSkills.map((skill) => `
    <tr>
      <td><strong>${escapeHtml(skill.displayName || skill.name)}</strong><br><span>${escapeHtml(skill.name)}</span></td>
      <td><span class="badge">${escapeHtml(skill.tool)}</span> <span class="badge muted-badge">${escapeHtml(skill.scope)}</span></td>
      <td><input data-skill="${escapeHtml(skill.id)}" data-field="alias" value="${escapeHtml(skill.alias || '')}"></td>
      <td>${escapeHtml((skill.subcommands || []).map((item) => item.name).join(', ') || '默认')}</td>
      <td>${skill.aliasOnly ? `<span class="badge warn-badge">alias-only</span> ${escapeHtml(skill.aliasOf || '')}` : '<span class="badge success-badge">主 skill</span>'}</td>
      <td title="${escapeHtml(skill.sourcePath)}">${escapeHtml(shortPath(skill.sourcePath))}</td>
    </tr>
  `).join('');

  tableEl.querySelectorAll('input[data-skill]').forEach((input) => {
    input.addEventListener('change', () => onAliasChange(input.dataset.skill, input.dataset.field, input.value));
  });
}
