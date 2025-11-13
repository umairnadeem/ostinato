# Contributing to Ostinato

Thank you for your interest in contributing to Ostinato! This document provides guidelines and instructions for contributing.

## Code of Conduct

By participating in this project, you agree to abide by our Code of Conduct. Please read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) before contributing.

## How Can I Contribute?

### Reporting Bugs

Before creating bug reports, please check existing issues to avoid duplicates. When creating a bug report, include:

- **Clear descriptive title**
- **Detailed steps to reproduce**
- **Expected vs actual behavior**
- **Environment details** (Node.js version, OS, etc.)
- **Code samples or test cases**

### Suggesting Enhancements

Enhancement suggestions are tracked as GitHub issues. When creating an enhancement suggestion, include:

- **Clear descriptive title**
- **Detailed description of the proposed functionality**
- **Use cases and examples**
- **Possible implementation approach**

### Pull Requests

1. **Fork the repository** and create your branch from `main`
2. **Follow the coding style** of the project
3. **Write clear commit messages**
4. **Include tests** for new functionality
5. **Update documentation** as needed
6. **Ensure all tests pass** before submitting

## Development Process

### Setup

```bash
# Clone your fork
git clone https://github.com/yourusername/ostinato.git
cd ostinato

# Install dependencies
npm install

# Build the project
npm run build

# Run tests
npm test
```

### Coding Standards

- **TypeScript**: Use strict typing, avoid `any` when possible
- **ESLint**: Code must pass linting (`npm run lint`)
- **Prettier**: Code must be formatted (`npm run format`)
- **Tests**: Maintain >80% code coverage
- **Documentation**: Add JSDoc comments for public APIs

### Commit Messages

Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```
type(scope): subject

body

footer
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

Example:
```
feat(core): add stream merging capability

Implement fan-in functionality to merge multiple streams
into a single output stream with configurable strategies.

Closes #123
```

### Testing

- Write unit tests for all new functionality
- Ensure existing tests still pass
- Aim for >80% code coverage
- Include integration tests for complex features

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage
```

### Documentation

- Update README.md for user-facing changes
- Add JSDoc comments for all public APIs
- Update CHANGELOG.md following [Keep a Changelog](https://keepachangelog.com/)
- Add examples for new features

## Project Structure

```
ostinato/
├── src/
│   ├── core/        # Core stream orchestration logic
│   ├── types/       # TypeScript type definitions
│   └── utils/       # Utility functions
├── dist/            # Compiled output (generated)
├── examples/        # Usage examples
├── docs/            # Additional documentation
└── __tests__/       # Test files
```

## Release Process

Releases are handled by maintainers:

1. Update version in `package.json`
2. Update `CHANGELOG.md`
3. Create a git tag
4. Push to GitHub
5. Publish to npm

## Questions?

Feel free to ask questions by:
- Opening an issue
- Starting a discussion on GitHub Discussions
- Reaching out to maintainers

## License

By contributing to Ostinato, you agree that your contributions will be licensed under the MIT License.
