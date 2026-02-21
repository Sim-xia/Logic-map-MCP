/**
 * LogicMap MCP Server - JSON Schema 定义
 * 
 * 本文件定义了所有 MCP 工具的输入参数 JSON Schema，用于验证客户端请求。
 */

import Ajv, { JSONSchemaType } from 'ajv';
import {
  AddNodeParams,
  LinkNodesParams,
  CreateViewParams,
  SearchCriteria,
  ProjectMetadata,
  NodeType,
  EdgeType
} from '../types/index.js';

// ============================================================================
// 初始化 AJV 验证器
// ============================================================================

/**
 * AJV 验证器实例
 * 
 * 配置选项：
 * - allErrors: 收集所有验证错误，而非在第一个错误时停止
 * - removeAdditional: 移除未在 schema 中定义的额外属性
 * - useDefaults: 使用 schema 中定义的默认值
 * - coerceTypes: 尝试类型强制转换（如字符串转数字）
 */
export const ajv = new Ajv({
  allErrors: true,
  removeAdditional: true,
  useDefaults: true,
  coerceTypes: false
});

// ============================================================================
// 通用 Schema 片段
// ============================================================================

/**
 * projectId 是 MCP 工具的“外层参数”，用于在同一 server 实例中切换读写不同项目。
 * 
 * 注意：AJV 配置了 removeAdditional: true，如果某个工具的 schema 未声明 projectId，
 * 则该字段会被静默移除，导致工具仍然使用默认项目。
 */
const projectIdSchema = {
  type: 'string',
  minLength: 1,
  maxLength: 200,
  pattern: '^[a-z0-9-]+$',
  nullable: true,
  description: '项目 ID（可选，默认使用当前项目）'
} as any;

type ProjectScoped = { projectId?: string | null };

type AddNodeToolParams = AddNodeParams & ProjectScoped;
type LinkNodesToolParams = LinkNodesParams & ProjectScoped;
type SearchNodesToolParams = SearchCriteria & ProjectScoped;

// ============================================================================
// 枚举值定义
// ============================================================================

const NODE_TYPES = Object.values(NodeType);
const EDGE_TYPES = Object.values(EdgeType);

// ============================================================================
// 工具参数 Schema 定义
// ============================================================================

/**
 * add_node 工具的参数 Schema
 */
export const addNodeSchema: JSONSchemaType<AddNodeToolParams> = {
  type: 'object',
  properties: {
    projectId: projectIdSchema,
    id: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      pattern: '^[a-z0-9-]+$',
      description: '节点唯一标识符（kebab-case）'
    },
    type: {
      type: 'string',
      enum: NODE_TYPES as any,
      description: '节点类型'
    },
    name: {
      type: 'string',
      minLength: 1,
      maxLength: 500,
      description: '节点显示名称'
    },
    description: {
      type: 'string',
      minLength: 1,
      maxLength: 5000,
      description: '节点语义描述'
    },
    files: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 1000
      },
      maxItems: 100,
      nullable: true,
      description: '关联的文件路径'
    },
    tags: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 100
      },
      maxItems: 50,
      nullable: true,
      description: '节点标签'
    },
    metadata: {
      type: 'object',
      nullable: true,
      required: [],
      description: '自定义元数据'
    }
  },
  required: ['id', 'type', 'name', 'description'],
  additionalProperties: false
};

/**
 * update_node 工具的参数 Schema
 */
export const updateNodeSchema = {
  type: 'object',
  properties: {
    projectId: projectIdSchema,
    id: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '要更新的节点 ID'
    },
    name: {
      type: 'string',
      minLength: 1,
      maxLength: 500,
      nullable: true,
      description: '新的节点名称'
    },
    description: {
      type: 'string',
      minLength: 1,
      maxLength: 5000,
      nullable: true,
      description: '新的节点描述'
    },
    files: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 1000
      },
      maxItems: 100,
      nullable: true,
      description: '新的文件路径列表'
    },
    tags: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 100
      },
      maxItems: 50,
      nullable: true,
      description: '新的标签列表'
    },
    metadata: {
      type: 'object',
      nullable: true,
      description: '新的元数据'
    }
  },
  required: ['id'],
  additionalProperties: false
};

/**
 * remove_node 工具的参数 Schema
 */
export const removeNodeSchema = {
  type: 'object',
  properties: {
    projectId: projectIdSchema,
    id: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '要删除的节点 ID'
    },
    cascade: {
      type: 'boolean',
      default: true,
      nullable: true,
      description: '是否级联删除相关的边'
    }
  },
  required: ['id'],
  additionalProperties: false
};

/**
 * link_nodes 工具的参数 Schema
 */
export const linkNodesSchema: JSONSchemaType<LinkNodesToolParams> = {
  type: 'object',
  properties: {
    projectId: projectIdSchema,
    from: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '源节点 ID'
    },
    to: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '目标节点 ID'
    },
    type: {
      type: 'string',
      enum: EDGE_TYPES as any,
      description: '关系类型'
    },
    description: {
      type: 'string',
      maxLength: 2000,
      nullable: true,
      description: '关系描述'
    },
    strength: {
      type: 'number',
      minimum: 0,
      maximum: 1,
      nullable: true,
      description: '关系强度 (0-1)'
    },
    metadata: {
      type: 'object',
      nullable: true,
      required: [],
      description: '自定义元数据'
    }
  },
  required: ['from', 'to', 'type'],
  additionalProperties: false
};

/**
 * unlink_nodes 工具的参数 Schema
 */
export const unlinkNodesSchema = {
  type: 'object',
  properties: {
    projectId: projectIdSchema,
    from: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '源节点 ID'
    },
    to: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '目标节点 ID'
    },
    type: {
      type: 'string',
      enum: EDGE_TYPES,
      nullable: true,
      description: '关系类型（可选，不指定则删除所有类型的边）'
    }
  },
  required: ['from', 'to'],
  additionalProperties: false
};

/**
 * query_node 工具的参数 Schema
 */
export const queryNodeSchema = {
  type: 'object',
  properties: {
    projectId: projectIdSchema,
    id: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '要查询的节点 ID'
    },
    includeNeighbors: {
      type: 'boolean',
      default: false,
      nullable: true,
      description: '是否包含邻居节点'
    },
    depth: {
      type: 'integer',
      minimum: 1,
      maximum: 5,
      default: 1,
      nullable: true,
      description: '查询深度'
    }
  },
  required: ['id'],
  additionalProperties: false
};

/**
 * search_nodes 工具的参数 Schema
 */
export const searchNodesSchema: JSONSchemaType<SearchNodesToolParams> = {
  type: 'object',
  properties: {
    projectId: projectIdSchema,
    query: {
      type: 'string',
      maxLength: 500,
      nullable: true,
      description: '文本搜索（名称、描述）'
    },
    types: {
      type: 'array',
      items: {
        type: 'string',
        enum: NODE_TYPES as any
      },
      maxItems: 10,
      nullable: true,
      description: '节点类型过滤'
    },
    tags: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 100
      },
      maxItems: 20,
      nullable: true,
      description: '标签过滤'
    },
    files: {
      type: 'array',
      items: {
        type: 'string',
        maxLength: 1000
      },
      maxItems: 50,
      nullable: true,
      description: '文件路径过滤'
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 1000,
      default: 100,
      nullable: true,
      description: '结果数量限制'
    }
  },
  required: [],
  additionalProperties: false
};

/**
 * query_path 工具的参数 Schema
 */
export const queryPathSchema = {
  type: 'object',
  properties: {
    from: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '起始节点 ID'
    },
    to: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '目标节点 ID'
    },
    maxDepth: {
      type: 'integer',
      minimum: 1,
      maximum: 10,
      default: 5,
      nullable: true,
      description: '最大深度限制'
    },
    edgeTypes: {
      type: 'array',
      items: {
        type: 'string',
        enum: EDGE_TYPES
      },
      maxItems: 10,
      nullable: true,
      description: '边类型过滤'
    }
  },
  required: ['from', 'to'],
  additionalProperties: false
};

/**
 * query_impact 工具的参数 Schema
 */
export const queryImpactSchema = {
  type: 'object',
  properties: {
    id: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '要分析影响的节点 ID'
    },
    maxDepth: {
      type: 'integer',
      minimum: 1,
      maximum: 10,
      default: 3,
      nullable: true,
      description: '最大深度限制'
    },
    includeIndirect: {
      type: 'boolean',
      default: true,
      nullable: true,
      description: '是否包含间接影响'
    }
  },
  required: ['id'],
  additionalProperties: false
};

/**
 * create_view 工具的参数 Schema
 */
export const createViewSchema: JSONSchemaType<CreateViewParams> = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      pattern: '^[a-z0-9-]+$',
      description: '视图名称（kebab-case）'
    },
    description: {
      type: 'string',
      minLength: 1,
      maxLength: 2000,
      description: '视图描述'
    },
    nodeFilter: {
      type: 'object',
      properties: {
        types: {
          type: 'array',
          items: {
            type: 'string',
            enum: NODE_TYPES as any
          },
          maxItems: 10,
          nullable: true
        },
        tags: {
          type: 'array',
          items: {
            type: 'string',
            maxLength: 100
          },
          maxItems: 20,
          nullable: true
        }
      },
      required: [],
      nullable: true,
      description: '节点过滤条件'
    },
    edgeFilter: {
      type: 'object',
      properties: {
        types: {
          type: 'array',
          items: {
            type: 'string',
            enum: EDGE_TYPES as any
          },
          maxItems: 10,
          nullable: true
        }
      },
      required: [],
      nullable: true,
      description: '边过滤条件'
    }
  },
  required: ['name', 'description'],
  additionalProperties: false
};

/**
 * update_view 工具的参数 Schema
 */
export const updateViewSchema = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '要更新的视图名称'
    },
    description: {
      type: 'string',
      minLength: 1,
      maxLength: 2000,
      nullable: true,
      description: '新的视图描述'
    },
    nodeFilter: {
      type: 'object',
      properties: {
        types: {
          type: 'array',
          items: {
            type: 'string',
            enum: NODE_TYPES
          },
          maxItems: 10,
          nullable: true
        },
        tags: {
          type: 'array',
          items: {
            type: 'string',
            maxLength: 100
          },
          maxItems: 20,
          nullable: true
        }
      },
      nullable: true,
      description: '新的节点过滤条件'
    },
    edgeFilter: {
      type: 'object',
      properties: {
        types: {
          type: 'array',
          items: {
            type: 'string',
            enum: EDGE_TYPES
          },
          maxItems: 10,
          nullable: true
        }
      },
      nullable: true,
      description: '新的边过滤条件'
    }
  },
  required: ['name'],
  additionalProperties: false
};

/**
 * query_view 工具的参数 Schema
 */
export const queryViewSchema = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '要查询的视图名称'
    }
  },
  required: ['name'],
  additionalProperties: false
};

/**
 * list_views 工具的参数 Schema
 */
export const listViewsSchema = {
  type: 'object',
  properties: {},
  required: [],
  additionalProperties: false
};

/**
 * create_project 工具的参数 Schema
 */
export const createProjectSchema: JSONSchemaType<ProjectMetadata> = {
  type: 'object',
  properties: {
    name: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: '项目名称'
    },
    description: {
      type: 'string',
      minLength: 1,
      maxLength: 2000,
      description: '项目描述'
    },
    workspacePath: {
      type: 'string',
      minLength: 1,
      maxLength: 1000,
      description: '工作区路径'
    }
  },
  required: ['name', 'description', 'workspacePath'],
  additionalProperties: false
};

/**
 * update_project 工具的参数 Schema
 */
export const updateProjectSchema = {
  type: 'object',
  properties: {
    id: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      pattern: '^[a-z0-9-]+$',
      description: '项目 ID（kebab-case）'
    },
    name: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      nullable: true,
      description: '新的项目名称'
    },
    description: {
      type: 'string',
      minLength: 1,
      maxLength: 2000,
      nullable: true,
      description: '新的项目描述'
    },
    workspacePath: {
      type: 'string',
      minLength: 1,
      maxLength: 1000,
      nullable: true,
      description: '新的工作区路径'
    }
  },
  required: ['id'],
  additionalProperties: false
};

/**
 * delete_project 工具的参数 Schema
 */
export const deleteProjectSchema = {
  type: 'object',
  properties: {
    id: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      pattern: '^[a-z0-9-]+$',
      description: '要删除的项目 ID（kebab-case）'
    }
  },
  required: ['id'],
  additionalProperties: false
};

/**
 * list_projects 工具的参数 Schema
 */
export const listProjectsSchema = {
  type: 'object',
  properties: {},
  required: [],
  additionalProperties: false
};

// ============================================================================
// 编译所有 Schema
// ============================================================================

/**
 * 编译后的验证器映射
 */
export const validators = {
  addNode: ajv.compile(addNodeSchema),
  updateNode: ajv.compile(updateNodeSchema),
  removeNode: ajv.compile(removeNodeSchema),
  linkNodes: ajv.compile(linkNodesSchema),
  unlinkNodes: ajv.compile(unlinkNodesSchema),
  queryNode: ajv.compile(queryNodeSchema),
  searchNodes: ajv.compile(searchNodesSchema),
  queryPath: ajv.compile(queryPathSchema),
  queryImpact: ajv.compile(queryImpactSchema),
  createView: ajv.compile(createViewSchema),
  updateView: ajv.compile(updateViewSchema),
  queryView: ajv.compile(queryViewSchema),
  listViews: ajv.compile(listViewsSchema),
  createProject: ajv.compile(createProjectSchema),
  updateProject: ajv.compile(updateProjectSchema),
  deleteProject: ajv.compile(deleteProjectSchema),
  listProjects: ajv.compile(listProjectsSchema)
};

// ============================================================================
// 验证辅助函数
// ============================================================================

/**
 * 验证工具参数
 * 
 * @param toolName 工具名称
 * @param params 参数对象
 * @returns 验证结果
 */
export function validateToolParams(toolName: string, params: any): {
  valid: boolean;
  errors?: string[];
} {
  const validator = validators[toolName as keyof typeof validators];
  
  if (!validator) {
    return {
      valid: false,
      errors: [`Unknown tool: ${toolName}`]
    };
  }
  
  const valid = validator(params);
  
  if (!valid && validator.errors) {
    const errors = validator.errors.map(err => {
      const path = err.instancePath || 'root';
      return `${path}: ${err.message}`;
    });
    
    return { valid: false, errors };
  }
  
  return { valid: true };
}

/**
 * 获取工具的 JSON Schema
 * 
 * @param toolName 工具名称
 * @returns JSON Schema 对象
 */
export function getToolSchema(toolName: string): any {
  const schemas: Record<string, any> = {
    addNode: addNodeSchema,
    updateNode: updateNodeSchema,
    removeNode: removeNodeSchema,
    linkNodes: linkNodesSchema,
    unlinkNodes: unlinkNodesSchema,
    queryNode: queryNodeSchema,
    searchNodes: searchNodesSchema,
    queryPath: queryPathSchema,
    queryImpact: queryImpactSchema,
    createView: createViewSchema,
    updateView: updateViewSchema,
    queryView: queryViewSchema,
    listViews: listViewsSchema,
    createProject: createProjectSchema,
    updateProject: updateProjectSchema,
    deleteProject: deleteProjectSchema,
    listProjects: listProjectsSchema
  };
  
  return schemas[toolName] || null;
}
