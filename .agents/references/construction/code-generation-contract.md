# Code Generation Contract

Code Generation runs per unit in two parts: plan approval, then generation.

## Inputs

- Unit design artifacts
- Unit story map
- NFR and infrastructure artifacts when executed
- `aidlc-docs/aidlc-state.md` for workspace root and project type
- Brownfield reverse-engineering `code-structure.md` when available

## Planning Artifact

Create `aidlc-docs/construction/plans/{unit-name}-code-generation-plan.md` with:

- Explicit numbered steps and checkboxes
- Exact target paths, never under `aidlc-docs/` for application code
- Story traceability
- Unit dependencies and interfaces
- Tests, docs summaries, migrations, API, UI, and deployment artifacts as applicable

Stop for explicit approval before generation.

## Generation Rules

- Execute exactly the next unchecked step.
- Mark completed plan steps `[x]` immediately.
- Application code goes in the workspace root or normal project directories.
- Documentation summaries go under `aidlc-docs/construction/{unit-name}/code/`.
- Brownfield: modify existing files in place; never create duplicate `modified`, `new`, or copy files.
- UI code must use stable automation-friendly selectors for interactive elements.

## Completion

Completion starts with `# Code Generation Complete - [unit-name]`, lists modified and created files, points to application code and documentation summary paths, and offers `Request Changes` or `Continue to Next Stage`.
