# 存储层

此目录包含数据持久化相关的实现。

## 组件

- `StorageManager.ts` - 存储管理器（任务 2.1）

## 存储格式

数据存储在 `~/.logicmap/projects/` 目录下：

```
~/.logicmap/
└── projects/
    └── {project-id}/
        ├── graph.json      # 图谱数据
        └── views.json      # 视图定义
```

## 实现计划

在任务 2.1 中实现 StorageManager。
