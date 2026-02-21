# MCP 服务器实现

此目录包含 Model Context Protocol (MCP) 服务器的实现。

## 组件

- `MCPServerHandler.ts` - MCP 服务器处理器（任务 8.1）
- `tools/` - MCP 工具定义目录

## 工具注册

### MVP 阶段（任务 8.2）
- add_node
- update_node
- remove_node
- link_nodes
- unlink_nodes
- query_node
- search_nodes

### Phase 2（任务 14.1）
- query_path
- query_impact
- create_view
- query_view
- list_views

## 实现计划

1. 任务 8.1: 实现 MCPServerHandler
2. 任务 8.2: 注册 MVP 工具
3. 任务 14.1: 注册 Phase 2 工具
