# Tasks: Add Skill Source Compiler

## 1. Converted metadata model

- [ ] 1.1 Extend Skillflow metadata types with optional converted source, CLI, generatedBy, and per-subcommand command metadata.
- [ ] 1.2 Extend schema validation to accept legacy records and validate converted metadata when present.
- [ ] 1.3 Add tests for converted `skillflow.json` import and legacy compatibility.

## 2. Converted skill discovery

- [ ] 2.1 Add `~/.skillflow/imported-skills` as a known global skill root.
- [ ] 2.2 Ensure missing converted skill root does not fail scanning.
- [ ] 2.3 Add tests proving converted child skill directories are discovered and sorted.

## 3. Registry and workflow metadata preservation

- [ ] 3.1 Preserve converted command metadata through normalization, registry save/load, and API responses.
- [ ] 3.2 Update UI display to surface converted source, CLI availability, confidence, risk level, and execution policy where useful.
- [ ] 3.3 Add focused web asset or API tests for converted metadata visibility.

## 4. Generated workflow safety instructions

- [ ] 4.1 Update generated workflow skill instructions to treat command templates as guidance, not automatic permission.
- [ ] 4.2 Include command availability, confirmation requirement, local verification, and risk metadata when a workflow references converted commands.
- [ ] 4.3 Add tests for generated workflow text covering unverified and confirmation-required converted commands.

## 5. Reusable skill-source-compiler skill spec

- [ ] 5.1 Define the expected `my-skills/skills/skill-source-compiler/` directory shape.
- [ ] 5.2 Draft the compiler `SKILL.md` behavior contract in project docs or generated fixture form.
- [ ] 5.3 Include examples for OpenSpec and Superpowers conversion outputs.
- [ ] 5.4 Document that GitHub URL, local source directory, and CLI help are supported inputs.
- [ ] 5.5 Document missing-CLI degradation behavior.

## 6. Verification

- [ ] 6.1 Run `npm test`.
- [ ] 6.2 Run `openspec validate add-skill-source-compiler --strict`.
- [ ] 6.3 Verify no implementation depends on a local clone of `my-skills`.
