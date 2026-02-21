# 核心服务

此目录包含 LogicMap 的核心业务逻辑服务。

## 服务列表

- `NodeService.ts` - 节点管理服务（任务 4.1）
- `EdgeService.ts` - 边管理服务（任务 5.1）
- `QueryService.ts` - 查询服务（任务 7.1, 11.1, 12.1）
- `ViewService.ts` - 视图管理服务（任务 13.1）

## 实现顺序

1. NodeService（任务 4.1）
2. EdgeService（任务 5.1）
3. QueryService - 基础查询（任务 7.1）
4. QueryService - 路径查询（任务 11.1）
5. QueryService - 影响分析（任务 12.1）
6. ViewService（任务 13.1）
