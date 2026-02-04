# Repository Guidelines

## Project Structure & Module Organization
- `src/` contains the React + TypeScript UI. Key areas: `src/components`, `src/hooks`, `src/stores`, `src/utils`, `src/types`.
- `src-tauri/` hosts the Rust backend and Tauri configuration. Core code lives in `src-tauri/src` (commands, agents, git), with permissions in `src-tauri/capabilities`.
- `docs/plans/` stores design plans and migration notes.
- `dist/` and `src-tauri/target` are build outputs and should not be edited.

## Build, Test, and Development Commands
- `npm run dev`: start the Vite dev server for the UI.
- `npm run build`: TypeScript project build (`tsc -b`) plus Vite production build.
- `npm run preview`: serve the production build locally.
- `npm run tauri dev`: run the desktop app with Tauri (use `npm run tauri build` for a release build).
- `npm run lint` / `npm run lint:fix`: run ESLint checks and auto-fix issues.
- `npm run format` / `npm run format:check`: format or verify formatting in `src/**/*.ts(x)`.

## Coding Style & Naming Conventions
- Use 2-space indentation, ES modules, and double quotes (align with current files).
- React components use `PascalCase.tsx` (e.g., `src/components/AgentPanel.tsx`).
- Hooks use `useThing.ts` naming (e.g., `src/hooks/useAgentOutput.ts`).
- Keep shared types in `src/types` and reusable helpers in `src/utils`.
- Format with Prettier and lint with ESLint (strict TypeScript rules).

## Testing Guidelines
- No automated test runner is configured yet. If you add tests, colocate under `src` (e.g., `src/__tests__/Something.test.tsx`) and add a matching script to `package.json`.

## Commit & Pull Request Guidelines
- Commit messages typically start with an emoji and an imperative summary; optional PR/issue numbers are in parentheses. Example: `✨ Add resizable panel layout (#14)`.
- PRs should include a short summary, steps to verify (commands run), and screenshots for UI changes. Link related issues or `docs/plans` entries when applicable.

## Agent Notes
- If you are running automated agents, also check `CLAUDE.md` and `GEMINI.md` for repo-specific tool guidance.
