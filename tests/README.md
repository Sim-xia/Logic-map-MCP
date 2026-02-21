# 测试文件

此目录包含所有测试文件。

## 测试类型

### 单元测试
- `storage/` - 存储层测试
- `services/` - 服务层测试
- `mcp/` - MCP 服务器测试

### 属性测试
- `properties/` - 基于属性的测试（使用 fast-check）

### 集成测试
- `integration/` - 端到端集成测试

## 测试覆盖率目标

- 核心服务: 90%
- 存储层: 90%
- MCP 处理器: 85%

## 运行测试

```bash
# 运行所有测试
npm test

# 监听模式
npm run test:watch

# 生成覆盖率报告
npm run test:coverage
```
