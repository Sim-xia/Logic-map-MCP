/**
 * LogicMap MCP Server - 核心数据类型定义
 * 
 * 本文件定义了知识图谱的核心数据结构，包括节点、边、图谱、视图等类型。
 */

// ============================================================================
// 枚举类型
// ============================================================================

/**
 * 节点类型枚举
 * 
 * - concept: 概念节点，表示抽象的业务概念或领域实体
 * - flow: 流程节点，表示业务流程或工作流
 * - module: 模块节点，表示代码模块或子系统
 * - component: 组件节点，表示具体的代码组件
 * - data: 数据节点，表示数据结构或数据实体
 * - external: 外部节点，表示外部系统或第三方服务
 */
export enum NodeType {
  CONCEPT = 'concept',
  FLOW = 'flow',
  MODULE = 'module',
  COMPONENT = 'component',
  DATA = 'data',
  EXTERNAL = 'external'
}

/**
 * 边类型枚举
 * 
 * - calls: 调用关系，表示一个节点调用另一个节点
 * - depends: 依赖关系，表示一个节点依赖另一个节点
 * - implements: 实现关系，表示一个节点实现另一个节点的接口或规范
 * - flows_to: 流转关系，表示数据或控制流从一个节点流向另一个节点
 * - uses_data: 数据使用关系，表示一个节点使用另一个节点的数据
 * - triggers: 触发关系，表示一个节点触发另一个节点的执行
 * - extends: 扩展关系，表示一个节点扩展另一个节点的功能
 */
export enum EdgeType {
  CALLS = 'calls',
  DEPENDS = 'depends',
  IMPLEMENTS = 'implements',
  FLOWS_TO = 'flows_to',
  USES_DATA = 'uses_data',
  TRIGGERS = 'triggers',
  EXTENDS = 'extends'
}

/**
 * 复杂度等级枚举
 */
export type ComplexityLevel = 'low' | 'medium' | 'high';

/**
 * 风险等级枚举
 */
export type RiskLevel = 'low' | 'medium' | 'high';

/**
 * 边方向枚举
 */
export type EdgeDirection = 'incoming' | 'outgoing' | 'both';

// ============================================================================
// 核心数据结构
// ============================================================================

/**
 * 节点接口
 * 
 * 表示知识图谱中的一个语义实体，可以是概念、流程、模块、组件、数据或外部系统。
 */
export interface Node {
  /** 唯一标识符（建议使用 kebab-case） */
  id: string;
  
  /** 节点类型 */
  type: NodeType;
  
  /** 显示名称 */
  name: string;
  
  /** 语义描述 */
  description: string;
  
  /** 关联的文件路径（可选） */
  files?: string[];
  
  /** 元数据 */
  metadata: {
    /** 标签（如 "核心"、"遗留代码"） */
    tags?: string[];
    
    /** 负责人 */
    owner?: string;
    
    /** 复杂度等级 */
    complexity?: ComplexityLevel;
    
    /** 自定义元数据 */
    [key: string]: any;
  };
}

/**
 * 边接口
 * 
 * 表示节点之间的关系，可以是调用、依赖、实现、流转、数据使用、触发或扩展关系。
 */
export interface Edge {
  /** 源节点 ID */
  from: string;
  
  /** 目标节点 ID */
  to: string;
  
  /** 关系类型 */
  type: EdgeType;
  
  /** 关系描述（可选） */
  description?: string;
  
  /** 元数据（可选） */
  metadata?: {
    /** 关系强度 (0-1) */
    strength?: number;
    
    /** 是否双向 */
    bidirectional?: boolean;
    
    /** 自定义元数据 */
    [key: string]: any;
  };
}

/**
 * 项目信息接口
 */
export interface ProjectInfo {
  /** 项目 ID */
  id: string;
  
  /** 项目名称 */
  name: string;
  
  /** 项目描述 */
  description: string;
  
  /** 工作区路径 */
  workspacePath: string;
  
  /** 创建时间（ISO 8601 格式） */
  createdAt: string;
  
  /** 更新时间（ISO 8601 格式） */
  updatedAt: string;
}

/**
 * 完整图谱接口
 * 
 * 表示一个完整的知识图谱，包含所有节点和边。
 */
export interface LogicMap {
  /** 数据格式版本（语义化版本） */
  version: string;
  
  /** 项目信息 */
  project: ProjectInfo;
  
  /** 节点字典（key 为 node.id） */
  nodes: Record<string, Node>;
  
  /** 边列表 */
  edges: Edge[];
}

/**
 * 视图接口
 * 
 * 表示一个预定义的子图视图，用于过滤和展示特定关注点。
 */
export interface View {
  /** 视图名称（唯一） */
  name: string;
  
  /** 视图描述 */
  description: string;
  
  /** 节点过滤条件（可选） */
  nodeFilter?: {
    /** 节点类型过滤 */
    types?: NodeType[];
    
    /** 标签过滤 */
    tags?: string[];
  };
  
  /** 边过滤条件（可选） */
  edgeFilter?: {
    /** 边类型过滤 */
    types?: EdgeType[];
  };
}

// ============================================================================
// 查询相关类型
// ============================================================================

/**
 * 搜索条件接口
 */
export interface SearchCriteria {
  /** 文本搜索（名称、描述） */
  query?: string;
  
  /** 节点类型过滤 */
  types?: NodeType[];
  
  /** 标签过滤 */
  tags?: string[];
  
  /** 文件路径过滤 */
  files?: string[];
  
  /** 结果数量限制 */
  limit?: number;
}

/**
 * 节点查询选项
 */
export interface QueryNodeOptions {
  /** 是否包含邻居节点 */
  includeNeighbors?: boolean;
  
  /** 查询深度 */
  depth?: number;
}

/**
 * 节点查询结果
 */
export interface NodeQueryResult {
  /** 节点信息 */
  node: Node;
  
  /** 入边列表 */
  incoming: Edge[];
  
  /** 出边列表 */
  outgoing: Edge[];
  
  /** 邻居节点列表（可选） */
  neighbors?: Node[];
}

/**
 * 路径查询选项
 */
export interface PathQueryOptions {
  /** 最大深度限制 */
  maxDepth?: number;
  
  /** 边类型过滤 */
  edgeTypes?: EdgeType[];
}

/**
 * 路径接口
 */
export interface Path {
  /** 节点 ID 序列 */
  nodes: string[];
  
  /** 边序列 */
  edges: Edge[];
  
  /** 路径长度 */
  length: number;
}

/**
 * 路径查询结果
 */
export interface PathQueryResult {
  /** 所有找到的路径 */
  paths: Path[];
}

/**
 * 影响查询选项
 */
export interface ImpactQueryOptions {
  /** 最大深度限制 */
  maxDepth?: number;
  
  /** 是否包含间接影响 */
  includeIndirect?: boolean;
}

/**
 * 影响节点接口
 */
export interface ImpactNode {
  /** 节点 ID */
  id: string;
  
  /** 节点类型 */
  type: NodeType;
  
  /** 节点名称 */
  name: string;
  
  /** 影响原因说明 */
  reason: string;
}

/**
 * 影响分析结果
 */
export interface ImpactQueryResult {
  /** 直接影响的节点 */
  directImpact: ImpactNode[];
  
  /** 间接影响的节点 */
  indirectImpact: ImpactNode[];
  
  /** 风险等级 */
  riskLevel: RiskLevel;
}

/**
 * 视图查询结果
 */
export interface ViewQueryResult {
  /** 视图定义 */
  view: View;
  
  /** 过滤后的节点列表 */
  nodes: Node[];
  
  /** 过滤后的边列表 */
  edges: Edge[];
}

// ============================================================================
// 错误类型
// ============================================================================

/**
 * 错误代码枚举
 */
export enum ErrorCode {
  // 节点相关错误
  NODE_ID_EXISTS = 'NODE_ID_EXISTS',
  NODE_NOT_FOUND = 'NODE_NOT_FOUND',
  INVALID_NODE_TYPE = 'INVALID_NODE_TYPE',
  INVALID_NODE_DATA = 'INVALID_NODE_DATA',
  
  // 边相关错误
  INVALID_NODE_REFERENCE = 'INVALID_NODE_REFERENCE',
  SELF_LOOP_NOT_ALLOWED = 'SELF_LOOP_NOT_ALLOWED',
  INVALID_EDGE_TYPE = 'INVALID_EDGE_TYPE',
  EDGE_NOT_FOUND = 'EDGE_NOT_FOUND',
  
  // 视图相关错误
  VIEW_NAME_EXISTS = 'VIEW_NAME_EXISTS',
  VIEW_NOT_FOUND = 'VIEW_NOT_FOUND',
  INVALID_VIEW_FILTER = 'INVALID_VIEW_FILTER',
  
  // 存储相关错误
  STORAGE_ERROR = 'STORAGE_ERROR',
  INVALID_DATA_FORMAT = 'INVALID_DATA_FORMAT',
  PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND',
  PROJECT_ALREADY_EXISTS = 'PROJECT_ALREADY_EXISTS',
  
  // 验证相关错误
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  PATH_TRAVERSAL_DETECTED = 'PATH_TRAVERSAL_DETECTED',
  STRING_TOO_LONG = 'STRING_TOO_LONG',
  DEPTH_LIMIT_EXCEEDED = 'DEPTH_LIMIT_EXCEEDED',
  RESULT_LIMIT_EXCEEDED = 'RESULT_LIMIT_EXCEEDED',
  
  // 通用错误
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  INVALID_PARAMETER = 'INVALID_PARAMETER'
}

/**
 * LogicMap 错误类
 */
export class LogicMapError extends Error {
  /** 错误代码 */
  code: ErrorCode;
  
  /** 错误详情 */
  details?: any;
  
  /** 恢复建议 */
  suggestion?: string;
  
  constructor(code: ErrorCode, message: string, details?: any, suggestion?: string) {
    super(message);
    this.name = 'LogicMapError';
    this.code = code;
    this.details = details;
    this.suggestion = suggestion;
    
    // 维护正确的原型链
    Object.setPrototypeOf(this, LogicMapError.prototype);
  }
  
  /**
   * 转换为 JSON 格式
   */
  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      details: this.details,
      suggestion: this.suggestion
    };
  }
}

// ============================================================================
// MCP 响应类型
// ============================================================================

/**
 * MCP 工具响应接口
 */
export interface MCPToolResponse<T = any> {
  /** 是否成功 */
  success: boolean;
  
  /** 响应数据 */
  data?: T;
  
  /** 错误信息 */
  error?: {
    code: ErrorCode;
    message: string;
    details?: any;
    suggestion?: string;
  };
}

/**
 * 项目元数据接口
 */
export interface ProjectMetadata {
  /** 项目名称 */
  name: string;
  
  /** 项目描述 */
  description: string;
  
  /** 工作区路径 */
  workspacePath: string;
}

/**
 * 项目列表项接口
 */
export interface ProjectListItem {
  /** 项目 ID */
  id: string;
  
  /** 项目名称 */
  name: string;
  
  /** 项目描述 */
  description: string;
  
  /** 工作区路径 */
  workspacePath: string;
  
  /** 创建时间 */
  createdAt: string;
  
  /** 更新时间 */
  updatedAt: string;
}

// ============================================================================
// 服务参数类型
// ============================================================================

/**
 * 添加节点参数
 */
export interface AddNodeParams {
  id: string;
  type: NodeType;
  name: string;
  description: string;
  files?: string[];
  tags?: string[];
  metadata?: Record<string, any>;
}

/**
 * 链接节点参数
 */
export interface LinkNodesParams {
  from: string;
  to: string;
  type: EdgeType;
  description?: string;
  strength?: number;
  metadata?: Record<string, any>;
}

/**
 * 创建视图参数
 */
export interface CreateViewParams {
  name: string;
  description: string;
  nodeFilter?: {
    types?: NodeType[];
    tags?: string[];
  };
  edgeFilter?: {
    types?: EdgeType[];
  };
}
