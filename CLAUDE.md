# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Ostinato is a multi-threaded, full-duplex stream orchestration framework designed specifically for LLM (Large Language Model) streams with fan-in/fan-out support. The library is built to work universally in both Node.js and browser environments.

**Key Features:**
- Multi-threaded processing for concurrent stream operations
- Full-duplex bidirectional communication
- Fan-in/fan-out patterns for stream merging and splitting
- LLM-optimized streaming capabilities
- TypeScript-first with full type safety

**Target Node.js Version:** >=16.0.0

## Build System

The project uses a multi-format build pipeline:

1. **TypeScript compilation** generates type definitions in `dist/types/`
2. **Rollup bundler** creates two module formats:
   - **ESM** (ES Modules): `dist/esm/index.js` - for modern module systems
   - **CJS** (CommonJS): `dist/cjs/index.js` - for Node.js compatibility
3. **rollup-plugin-dts** bundles type definitions to `dist/index.d.ts`

The build process is orchestrated through three commands that run sequentially:
```bash
npm run clean          # Removes dist/ directory
npm run build:types    # TypeScript compilation (types only)
npm run build:rollup   # Rollup bundling (ESM + CJS + bundled types)
npm run build          # Runs all three in sequence
```

**Important:** The Rollup config is `rollup.config.mjs` (not `.js`) to support ES modules syntax.

## Development Commands

```bash
# Build
npm run build          # Full production build (clean + types + rollup)
npm run dev            # Watch mode with Rollup (-w flag)

# Testing
npm test               # Run all Jest tests
npm run test:watch     # Run tests in watch mode
npm run test:coverage  # Generate coverage report (>80% threshold required)

# Code Quality
npm run lint           # ESLint check (TypeScript strict rules)
npm run lint:fix       # Auto-fix linting issues
npm run format         # Format code with Prettier
npm run format:check   # Check formatting without changes
```

## Code Architecture

### Module Organization

```
src/
├── core/        # Core stream orchestration logic
├── types/       # TypeScript type definitions
└── utils/       # Utility functions and helpers
```

The `src/index.ts` file serves as the main entry point and should export all public APIs.

### TypeScript Configuration

The project uses **strict mode** with additional safety flags enabled:
- `noUnusedLocals`, `noUnusedParameters`: No unused variables allowed
- `noImplicitReturns`: All code paths must return a value
- `noUncheckedIndexedAccess`: Array/object access returns `T | undefined`
- `noPropertyAccessFromIndexSignature`: Index signatures require bracket notation
- `isolatedModules`: Each file must be transpilable independently

Two separate TypeScript configs exist:
- `tsconfig.json`: Main development config
- `tsconfig.build.json`: Production build config (extends main, excludes tests)

### ESLint Rules

- `@typescript-eslint/no-explicit-any`: Warn (avoid `any` types)
- `@typescript-eslint/no-floating-promises`: Error (all promises must be handled)
- `@typescript-eslint/no-misused-promises`: Error (promises must be used correctly)
- `no-console`: Warn (only `console.warn` and `console.error` allowed)
- Unused variables starting with `_` are allowed (e.g., `_unusedParam`)

## Testing Standards

- Use Jest with ts-jest for TypeScript support
- Tests should be colocated with source files or in `__tests__/` directories
- Maintain **>80% code coverage** (enforced in jest.config.js)
- Test file patterns: `*.test.ts`, `*.spec.ts`, or `__tests__/**/*.ts`

## Commit Message Convention

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

body

footer
```

**Types:** `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

Example:
```
feat(core): add stream merging capability

Implement fan-in functionality to merge multiple streams
into a single output stream with configurable strategies.

Closes #123
```

## Public API Guidelines

- All public APIs must have JSDoc comments
- Update CHANGELOG.md following [Keep a Changelog](https://keepachangelog.com/)
- Add usage examples to `examples/` directory for new features
- Update README.md for user-facing changes

## Publishing

The package is published with only the `dist/`, `README.md`, and `LICENSE` files (defined in package.json `files` field). The `.npmignore` file explicitly excludes source files, configs, and development artifacts.

**NPM Lifecycle Hooks:**
- `prepublishOnly`: Runs lint + test + build before publishing
- `preversion`: Runs lint + test before version bump
- `version`: Formats code and stages changes
- `postversion`: Pushes to git with tags
