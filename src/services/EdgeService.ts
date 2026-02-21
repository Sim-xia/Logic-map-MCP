/**
 * LogicMap MCP Server - Edge Service
 * 
 * 负责管理节点之间的关系（边），包括：
 * - 建立关系（验证节点存在、防止自环）
 * - 删除关系
 * - 获取节点的所有关系（支持方向过滤）
 * - 检查关系是否存在
 */

import {
  Edge,
  EdgeType,
  EdgeDirection,
  LinkNodesParams,
  LogicMapError,
  ErrorCode
} from '../types/index.js';
import { StorageManager } from '../storage/StorageManager.js';

/**
 * Edge Service 类
 * 
 * 管理知识图谱中节点之间的关系
 */
export class EdgeService {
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
   * 建立节点之间的关系
   * 
   * 验证需求: 2.1, 2.2, 2.3
   * 
   * @param params 链接参数
   * @returns 创建的边
   */
  async linkNodes(params: LinkNodesParams): Promise<Edge> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 验证源节点存在（需求 2.1）
    if (!graph.nodes[params.from]) {
      throw new LogicMapError(
        ErrorCode.INVALID_NODE_REFERENCE,
        `Source node "${params.from}" does not exist`,
        { from: params.from, to: params.to },
        'Create the source node first or check the node ID'
      );
    }
    
    // 验证目标节点存在（需求 2.1）
    if (!graph.nodes[params.to]) {
      throw new LogicMapError(
        ErrorCode.INVALID_NODE_REFERENCE,
        `Target node "${params.to}" does not exist`,
        { from: params.from, to: params.to },
        'Create the target node first or check the node ID'
      );
    }
    
    // 防止自环（需求 2.2）
    if (params.from === params.to) {
      throw new LogicMapError(
        ErrorCode.SELF_LOOP_NOT_ALLOWED,
        'Self-loop is not allowed: source and target nodes cannot be the same',
        { from: params.from, to: params.to },
        'Use different source and target nodes'
      );
    }
    
    // 验证边类型（需求 2.3）
    if (!Object.values(EdgeType).includes(params.type)) {
      throw new LogicMapError(
        ErrorCode.INVALID_EDGE_TYPE,
        `Invalid edge type: ${params.type}`,
        { type: params.type, validTypes: Object.values(EdgeType) },
        'Use one of the valid edge types'
      );
    }
    
    // 验证 strength 范围（如果提供）
    if (params.strength !== undefined && (params.strength < 0 || params.strength > 1)) {
      throw new LogicMapError(
        ErrorCode.INVALID_PARAMETER,
        'Edge strength must be between 0 and 1',
        { strength: params.strength },
        'Provide a strength value between 0 and 1'
      );
    }
    
    // 构建边对象
    const edge: Edge = {
      from: params.from,
      to: params.to,
      type: params.type,
      description: params.description,
      metadata: params.metadata
    };
    
    // 如果提供了 strength，添加到 metadata
    if (params.strength !== undefined) {
      edge.metadata = {
        ...edge.metadata,
        strength: params.strength
      };
    }
    
    // 添加到图谱
    graph.edges.push(edge);
    
    // 保存图谱
    await this.storage.saveGraph(this.projectId, graph);
    
    return edge;
  }
  
  /**
   * 删除节点之间的关系
   * 
   * 验证需求: 2.4
   * 
   * @param from 源节点 ID
   * @param to 目标节点 ID
   * @param type 边类型（可选，如果不提供则删除所有类型的边）
   */
  async unlinkNodes(from: string, to: string, type?: EdgeType): Promise<void> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 记录删除前的边数量
    const beforeCount = graph.edges.length;
    
    // 删除匹配的边
    if (type) {
      // 删除指定类型的边
      graph.edges = graph.edges.filter(
        edge => !(edge.from === from && edge.to === to && edge.type === type)
      );
    } else {
      // 删除所有类型的边
      graph.edges = graph.edges.filter(
        edge => !(edge.from === from && edge.to === to)
      );
    }
    
    // 检查是否有边被删除
    const afterCount = graph.edges.length;
    if (beforeCount === afterCount) {
      // 没有边被删除，抛出错误
      throw new LogicMapError(
        ErrorCode.EDGE_NOT_FOUND,
        `Edge from "${from}" to "${to}"${type ? ` with type "${type}"` : ''} not found`,
        { from, to, type },
        'Check the node IDs and edge type'
      );
    }
    
    // 保存图谱（需求 2.4：保留源节点和目标节点不变）
    await this.storage.saveGraph(this.projectId, graph);
  }
  
  /**
   * 获取节点的所有关系
   * 
   * 验证需求: 2.5
   * 
   * @param nodeId 节点 ID
   * @param direction 方向过滤（incoming/outgoing/both，默认 both）
   * @returns 边列表
   */
  async getNodeEdges(nodeId: string, direction: EdgeDirection = 'both'): Promise<Edge[]> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 检查节点是否存在
    if (!graph.nodes[nodeId]) {
      throw new LogicMapError(
        ErrorCode.NODE_NOT_FOUND,
        `Node with ID "${nodeId}" not found`,
        { id: nodeId },
        'Check the node ID or create the node first'
      );
    }
    
    // 根据方向过滤边（需求 2.5）
    let edges: Edge[] = [];
    
    switch (direction) {
      case 'incoming':
        // 只返回指向该节点的边
        edges = graph.edges.filter(edge => edge.to === nodeId);
        break;
        
      case 'outgoing':
        // 只返回从该节点出发的边
        edges = graph.edges.filter(edge => edge.from === nodeId);
        break;
        
      case 'both':
      default:
        // 返回所有相关的边
        edges = graph.edges.filter(edge => edge.from === nodeId || edge.to === nodeId);
        break;
    }
    
    return edges;
  }
  
  /**
   * 检查关系是否存在
   * 
   * 验证需求: 2.6
   * 
   * @param from 源节点 ID
   * @param to 目标节点 ID
   * @param type 边类型（可选，如果不提供则检查是否存在任意类型的边）
   * @returns 是否存在
   */
  async edgeExists(from: string, to: string, type?: EdgeType): Promise<boolean> {
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 检查边是否存在（需求 2.6）
    if (type) {
      // 检查指定类型的边
      return graph.edges.some(
        edge => edge.from === from && edge.to === to && edge.type === type
      );
    } else {
      // 检查任意类型的边
      return graph.edges.some(
        edge => edge.from === from && edge.to === to
      );
    }
  }
}
