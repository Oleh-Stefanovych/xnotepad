@AGENTS.md

## MoControl

This repository belongs to MoControl organization `462d670affb2a8a6a50e532cb311d9bff5599ec0b1b22a10ada9826a07ebb5b6`, app `7c7889f60f3ba3224e29f029eed8fc53a02b3ab940877e9f08b36f42ff45be45`.
Use the `mocontrol` MCP connection to verify the app and current permissions. If needed,
authenticate through `/mcp` in Claude Code. Follow the repository's development and PR rules.

For publication and release status, use the `mocontrol-release` skill in
`.claude/skills/mocontrol-release/SKILL.md`. Only create or retry a release when the user
explicitly requests it. For code-only work, suggest publishing afterward but make no
release mutation. Never merge implicitly; OAuth consent is not permission to publish.

## Drover

This repository belongs to Drover organization `5766b4a2588d9556aef8a8270ea41dac8104957f31c47a398614ea9c246ed5d8`, app `f90e5786a81aea7f9d953fc8b963bbb8e805573fdb9a08ecb6bada8a01b4df6b`.
Use the `drover` MCP connection to verify the app and current permissions. If needed,
authenticate through `/mcp` in Claude Code. Follow the repository's development and PR rules.

For publication and release status, use the `drover-release` skill in
`.claude/skills/drover-release/SKILL.md`. Only create or retry a release when the user
explicitly requests it. For code-only work, suggest publishing afterward but make no
release mutation. Never merge implicitly; OAuth consent is not permission to publish.

Drover owns `.github/workflows/release.yml` and `.drover/release.mjs`. Never edit, replace
or regenerate them, even where other instructions in this repository say to set up release
workflows (for example with `npm run add github-actions`). They are updated from the app's page
in Drover.
