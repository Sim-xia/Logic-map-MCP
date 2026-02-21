/**
 * LogicMap MCP Server - Node Service
 * 
 * 负责节点的 CRUD 操作，包括：
 * - 添加节点（验证 ID 唯一性）
 * - 更新节点（保持 ID 不变）
 * - 删除节点（支持级联删除）
 * - 获取节点
 * - 搜索节点（按类型、标签、文件路径、文本）
 */

import {
  Node,
  NodeType,
  AddNodeParams,
  SearchCriteria,
  LogicMapError,
  ErrorCode
} from '../types/index.js';
import { StorageManager } from '../storage/StorageManager.js';

/**
 * Node Service 类
 * 
 * 管理知识图谱中的节点
 */
export class NodeService {
  /** Storage Manager 实例 */
  private storage: StorageManager;
  
  /** 当前项目 ID */
  private projectId: string;
  
  /**
   * 构造函数
   * 
   * @param storage Storage Manager 实例
   * @param projectId 项目 ID
   */
  constructor(storage: StorageManager, projectId: string) {
    this.storage = storage;
    this.projectId = projectId;
  }
  
  /**
   * 添加节点
   * 
   * 验证需求: 1.1, 1.2, 1.3
   * 
   * @param params 节点参数
   * @returns 创建的节点
   */
  async addNode(params: AddNodeParams): Promise<Node> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 验证节点 ID 唯一性（需求 1.1）
    if (graph.nodes[params.id]) {
      throw new LogicMapError(
        ErrorCode.NODE_ID_EXISTS,
        `Node with ID "${params.id}" already exists`,
        { id: params.id, existingNode: graph.nodes[params.id] },
        'Use a different ID or update the existing node'
      );
    }
    
    // 验证节点类型（需求 1.2）
    if (!Object.values(NodeType).includes(params.type)) {
      throw new LogicMapError(
        ErrorCode.INVALID_NODE_TYPE,
        `Invalid node type: ${params.type}`,
        { type: params.type, validTypes: Object.values(NodeType) },
        'Use one of the valid node types'
      );
    }
    
    // 验证名称和描述非空（需求 1.3）
    if (!params.name || params.name.trim().length === 0) {
      throw new LogicMapError(
        ErrorCode.INVALID_NODE_DATA,
        'Node name cannot be empty',
        { name: params.name },
        'Provide a non-empty name'
      );
    }
    
    if (!params.description || params.description.trim().length === 0) {
      throw new LogicMapError(
        ErrorCode.INVALID_NODE_DATA,
        'Node description cannot be empty',
        { description: params.description },
        'Provide a non-empty description'
      );
    }
    
    // 构建节点对象
    const node: Node = {
      id: params.id,
      type: params.type,
      name: params.name,
      description: params.description,
      files: params.files,
      metadata: {
        tags: params.tags,
        ...params.metadata
      }
    };
    
    // 添加到图谱
    graph.nodes[params.id] = node;
    
    // 保存图谱
    await this.storage.saveGraph(this.projectId, graph);
    
    return node;
  }
  
  /**
   * 更新节点
   * 
   * 验证需求: 1.4
   * 
   * @param id 节点 ID
   * @param updates 更新内容
   * @returns 更新后的节点
   */
  async updateNode(id: string, updates: Partial<Omit<Node, 'id' | 'type'>>): Promise<Node> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 检查节点是否存在
    const node = graph.nodes[id];
    if (!node) {
      throw new LogicMapError(
        ErrorCode.NODE_NOT_FOUND,
        `Node with ID "${id}" not found`,
        { id },
        'Check the node ID or create the node first'
      );
    }
    
    // 验证名称非空（如果提供）
    if (updates.name !== undefined && (!updates.name || updates.name.trim().length === 0)) {
      throw new LogicMapError(
        ErrorCode.INVALID_NODE_DATA,
        'Node name cannot be empty',
        { name: updates.name },
        'Provide a non-empty name'
      );
    }
    
    // 验证描述非空（如果提供）
    if (updates.description !== undefined && (!updates.description || updates.description.trim().length === 0)) {
      throw new LogicMapError(
        ErrorCode.INVALID_NODE_DATA,
        'Node description cannot be empty',
        { description: updates.description },
        'Provide a non-empty description'
      );
    }
    
    // 更新节点（保持 ID 和 type 不变）
    const updatedNode: Node = {
      ...node,
      name: updates.name ?? node.name,
      description: updates.description ?? node.description,
      files: updates.files ?? node.files,
      metadata: {
        ...node.metadata,
        ...updates.metadata
      }
    };
    
    // 如果提供了 tags，更新 metadata 中的 tags
    if (updates.metadata && 'tags' in updates.metadata) {
      updatedNode.metadata.tags = updates.metadata.tags;
    }
    
    // 保存到图谱
    graph.nodes[id] = updatedNode;
    
    // 保存图谱
    await this.storage.saveGraph(this.projectId, graph);
    
    return updatedNode;
  }
  
  /**
   * 删除节点
   * 
   * 验证需求: 1.5
   * 
   * @param id 节点 ID
   * @param cascade 是否级联删除相关的边（默认 true）
   */
  async removeNode(id: string, cascade: boolean = true): Promise<void> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 检查节点是否存在
    if (!graph.nodes[id]) {
      throw new LogicMapError(
        ErrorCode.NODE_NOT_FOUND,
        `Node with ID "${id}" not found`,
        { id },
        'Check the node ID'
      );
    }
    
    // 删除节点
    delete graph.nodes[id];
    
    // 级联删除相关的边（需求 1.5）
    if (cascade) {
      graph.edges = graph.edges.filter(edge => edge.from !== id && edge.to !== id);
    }
    
    // 保存图谱
    await this.storage.saveGraph(this.projectId, graph);
  }
  
  /**
   * 获取节点
   * 
   * 验证需求: 1.6
   * 
   * @param id 节点 ID
   * @returns 节点信息，如果不存在返回 null
   */
  async getNode(id: string): Promise<Node | null> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 返回节点（包括完整的元数据）
    return graph.nodes[id] || null;
  }
  
  /**
   * 搜索节点
   * 
   * 验证需求: 1.7
   * 
   * @param criteria 搜索条件
   * @returns 匹配的节点列表
   */
  async searchNodes(criteria: SearchCriteria): Promise<Node[]> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 获取所有节点
    let nodes = Object.values(graph.nodes);
    
    // 按类型过滤
    if (criteria.types && criteria.types.length > 0) {
      nodes = nodes.filter(node => criteria.types!.includes(node.type));
    }
    
    // 按标签过滤
    if (criteria.tags && criteria.tags.length > 0) {
      nodes = nodes.filter(node => {
        const nodeTags = node.metadata.tags || [];
        return criteria.tags!.some(tag => nodeTags.includes(tag));
      });
    }
    
    // 按文件路径过滤
    if (criteria.files && criteria.files.length > 0) {
      nodes = nodes.filter(node => {
        const nodeFiles = node.files || [];
        return criteria.files!.some(file => nodeFiles.includes(file));
      });
    }
    
    // 按文本内容搜索（名称和描述）
    if (criteria.query && criteria.query.trim().length > 0) {
      const query = criteria.query.toLowerCase();
      nodes = nodes.filter(node => {
        const nameMatch = node.name.toLowerCase().includes(query);
        const descMatch = node.description.toLowerCase().includes(query);
        return nameMatch || descMatch;
      });
    }
    
    // 限制结果数量
    const limit = criteria.limit || 100;
    if (nodes.length > limit) {
      nodes = nodes.slice(0, limit);
    }
    
    return nodes;
  }
}
