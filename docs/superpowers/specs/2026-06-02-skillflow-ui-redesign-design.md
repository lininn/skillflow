# Skillflow UI Redesign Design

## Goal

Redesign the Skillflow local web UI from a rough MVP interface into a guided, polished workflow-building workspace.

The UI should feel closer to Linear or Notion: quiet, structured, readable, and confident. The first screen should help the user understand project status and the next useful action instead of dropping them into a dense table.

## Current State

Skillflow already has a functional MVP:

- Scan known Claude/Codex/Cursor skill directories.
- Import skills from a selected folder or real filesystem path.
- Persist a visible skill registry.
- Create workflow drafts from layered skill selections.
- Configure node prompts and edge prompts.
- Validate, save, and generate workflow skills.

The main gap is product quality. The current UI has working controls, but the information architecture, visual hierarchy, spacing, empty states, and designer layout make the product feel unfinished.

## Design Direction

Use a three-part product structure:

1. **Workspace home**: guided overview and quick actions.
2. **Resource library**: skill discovery, filtering, and registry management.
3. **Workflow builder**: layered workflow creation and visual graph configuration.

This preserves the current product model while making the interface easier to understand and more visually credible.

## Information Architecture

### Workspace Home

The first tab becomes a dashboard-style workspace.

It should show:

- Product identity and a short explanation of what Skillflow does.
- Metric cards for imported resources, global resources, project resources, and current workflow draft status.
- Primary quick actions: scan known directories, import a folder, create workflow.
- A concise "how it works" section explaining the flow: import resources → choose layers → connect nodes → generate Skill.
- Helpful empty states when no resources are imported yet.

This screen should answer: "What is available, and what should I do next?"

### Resource Library

The existing `全部 Skills` area becomes a resource library.

It should keep the current scan, manual import, path fallback, filters, alias editing, and save behavior, but present them with better hierarchy:

- Search and filters at the top.
- Summary or empty state before the table when useful.
- Cleaner table styling with softer borders, better row spacing, and badges for tool/scope/kind.
- Clear distinction between primary actions and secondary maintenance actions.

The table can remain because alias editing and paths are information-dense, but it should no longer look like the product's default landing experience.

### Workflow Builder

The workflow flow keeps the current two-step model:

1. Configure workflow name, scope, target tool, and layers.
2. Enter the visual designer to connect nodes and configure prompts.

The design should make this feel intentional:

- Use a step indicator for "Define → Select layers → Design → Generate".
- Put workflow metadata in a card.
- Put resource filters and selected-layer progress in a separate card.
- Make selected resources feel like cards rather than raw checkboxes.

### Designer

The designer should feel like a real builder surface:

- Central canvas gets more breathing room and a subtle dotted/grid background.
- Nodes become polished cards with clear labels, metadata, and action affordances.
- Edges use a calmer accent color and remain readable.
- Right inspector becomes a structured property panel with selected node state, connection state, edge prompt, and node prompt.
- Toolbar controls become compact and visually grouped.
- Empty designer state should guide the user back to workflow creation.

The current graph logic can remain. The redesign focuses on structure and presentation, not a new graph engine.

## Visual System

### Style

- Light theme only for this iteration.
- Warm off-white app background.
- White cards with subtle borders and low-opacity shadows.
- Dark text with muted secondary text.
- A restrained emerald/teal accent for primary actions and active states.
- Minimal use of heavy dark panels.

### Components

Use reusable CSS patterns:

- `card` for surface grouping.
- `metric-card` for dashboard stats.
- `badge` for tool, scope, kind, status.
- `button` variants for primary, secondary, and ghost actions.
- `empty-state` for no registry and no workflow cases.
- `stepper` for workflow progress.

### Layout

- Replace the heavy fixed dark sidebar with a lighter navigation rail.
- Keep a two-column application shell on desktop.
- Collapse to a single-column layout on smaller screens.
- Ensure the designer remains usable by stacking inspector below canvas on mobile widths.

## Data and State

No API contract changes are required.

The frontend can derive dashboard metrics from the existing registry and workflow state:

- Total resources: `state.registry.skills.length`.
- Global resources: skills where `scope === 'global'`.
- Project resources: skills where `scope === 'project'`.
- Workflow draft: whether `state.workflow` exists and how many nodes/edges it has.

No persistent storage changes are required.

## Implementation Scope

In scope:

- Update `src/web/index.html` structure for the new tabs and dashboard.
- Update `src/web/styles.css` with the new visual system and responsive layout.
- Update `src/web/app.js` render functions and selectors to support the new dashboard, resource library labels, stepper text, and improved empty states.
- Keep existing API routes and workflow data shape.
- Keep existing tests, updating only if static asset expectations change.

Out of scope:

- Adding a frontend framework.
- Replacing the graph engine.
- Dragging resources directly from the library into the canvas.
- Dark mode.
- Multi-workflow management or workflow history.
- Server-side persistence model changes.

## Testing

Run:

```bash
npm test
```

Manually verify the web UI by starting the local UI and checking:

- Initial dashboard with an empty registry.
- Scan/import controls remain available.
- Resource library filtering still works.
- Workflow creation still creates and saves a draft.
- Designer renders nodes, allows node selection, edge creation, prompt editing, validation, save, and generation entry points.
- Responsive layout does not collapse into unusable controls.

## Success Criteria

The redesign is successful when:

- The first screen clearly guides the user toward scanning/importing or creating a workflow.
- The UI looks intentionally designed rather than assembled from default controls.
- Existing core functionality still works.
- The designer feels like a builder surface, not a raw debug view.
- The code remains framework-free and maintainable within the current project structure.
