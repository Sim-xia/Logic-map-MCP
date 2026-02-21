# Contributing to LogicMap MCP Server

Thank you for your interest in contributing to LogicMap! This document provides guidelines for contributing to the project.

## Development Setup

1. Clone the repository
2. Install dependencies: `npm install`
3. Build the project: `npm run build`
4. Run tests: `npm test`

## Code Style

- Use TypeScript with strict mode enabled
- Follow existing code formatting (2 spaces, single quotes)
- Run `npm run lint` and `npm run format` before committing
- Ensure all tests pass with `npm test`

## Testing

- Write tests for new features using Vitest
- Maintain test coverage above 90% for core services
- Run `npm run test:coverage` to check coverage

## Pull Request Process

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make your changes and commit with clear messages
4. Push to your fork and submit a pull request
5. Ensure CI passes and address any review comments

## Reporting Issues

- Use GitHub Issues to report bugs or suggest features
- Provide clear reproduction steps for bugs
- Include relevant error messages and logs

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
