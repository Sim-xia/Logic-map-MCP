# LogicMap MCP Server

A semantic knowledge graph tool for projects, powered by the Model Context Protocol (MCP). Unlike traditional code indexing tools, LogicMap focuses on capturing business logic, concepts, and semantic relationships rather than just file structures.

## Features

- **Semantic Knowledge Graph**: Record business logic and conceptual relationships, not just code structure
- **Language Agnostic**: No dependency on specific language parsers, supports any language
- **Human-AI Collaboration**: AI assists in building the graph, humans provide semantic annotations
- **Progressive Construction**: Start with core flows, no need to index the entire project at once
- **MCP Protocol Integration**: Seamlessly integrates with AI agents and IDEs through standard protocol

## Installation

```bash
npm install
npm run build
```

## Usage

### As MCP Server

Add to your MCP client configuration (e.g., Kiro, Claude Desktop):

```json
{
  "mcpServers": {
    "logicmap": {
      "command": "node",
      "args": ["/path/to/logicmap-mcp-server/dist/index.js"]
    }
  }
}
```

### Available Tools

#### Project Management
- `createProject` - Create a new project
- `updateProject` - Update project metadata
- `deleteProject` - Delete a project
- `listProjects` - List all projects

#### Node Management
- `addNode` - Add a semantic node (concept, flow, module, component, data, external)
- `updateNode` - Update node information
- `removeNode` - Remove a node and its relationships

#### Relationship Management
- `linkNodes` - Create relationships (calls, depends, implements, flows_to, uses_data, triggers, extends)
- `unlinkNodes` - Remove relationships

#### Query Tools
- `queryNode` - Get node details and relationships
- `searchNodes` - Search nodes by criteria (type, tags, files, text)

## Development

```bash
# Build project
npm run build

# Development mode (watch)
npm run dev

# Run tests
npm test

# Test with coverage
npm run test:coverage

# Lint
npm run lint

# Format
npm run format
```

## Project Structure

```
logicmap-mcp-server/
├── src/
│   ├── index.ts           # Entry point
│   ├── types/             # Type definitions
│   ├── schemas/           # JSON Schema definitions
│   ├── services/          # Core services
│   ├── storage/           # Storage layer
│   └── mcp/               # MCP server implementation
├── tests/                 # Test files
└── dist/                  # Build output
```

## Tech Stack

- **Runtime**: Node.js >= 18.0.0
- **Language**: TypeScript 5.3+
- **Protocol**: Model Context Protocol (MCP)
- **Testing**: Vitest + fast-check
- **Storage**: JSON files with file locking

## Example Usage

```typescript
// Add a semantic node
await addNode({
  id: "user-auth-flow",
  type: "flow",
  name: "User Authentication Flow",
  description: "Handles user login, token validation, and permission checks",
  files: ["src/auth/controller.ts", "src/auth/service.ts"],
  tags: ["core", "security"]
});

// Create a relationship
await linkNodes({
  from: "login-button",
  to: "user-auth-flow",
  type: "triggers",
  description: "User clicks login button to trigger auth flow"
});

// Query node relationships
const result = await queryNode({
  id: "user-auth-flow",
  includeNeighbors: true,
  depth: 2
});
```

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
