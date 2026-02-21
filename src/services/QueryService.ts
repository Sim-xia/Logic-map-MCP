/**
 * LogicMap MCP Server - Query Service
 * 
 * 提供图谱查询功能，包括：
 * - queryNode() - 查询节点详情，包括入边、出边、邻居节点
 * - searchNodes() - 搜索节点（复用 NodeService）
 * - 边索引结构以加速查询
 */

import {
  Node,
  Edge,
  QueryNodeOptions,
  NodeQueryResult,
  SearchCriteria,
  LogicMapError,
  ErrorCode
} from '../types/index.js';
import { StorageManager } from '../storage/StorageManager.js';
import { NodeService } from './NodeService.js';

/**
 * 边索引结构
 * 
 * 用于加速边查询，按源节点和目标节点建立索引
 */
interface EdgeIndex {
  /** 按源节点索引的边（key 为源节点 ID） */
  bySource: Map<string, Edge[]>;
  
  /** 按目标节点索引的边（key 为目标节点 ID） */
  byTarget: Map<string, Edge[]>;
}

/**
 * Query Service 类
 * 
 * 提供图谱查询和分析功能
 */
export class QueryService {
  /** Storage Manager 实例 */
  private storage: StorageManager;
  
  /** 当前项目 ID */
  private projectId: string;
  
  /** Node Service 实例 */
  private nodeService: NodeService;
  
  /** 边索引缓存 */
  private edgeIndexCache: EdgeIndex | null = null;
  
  /**
   * 构造函数
   * 
   * @param storage Storage Manager 实例
   * @param projectId 项目 ID
   */
  constructor(storage: StorageManager, projectId: string) {
    this.storage = storage;
    this.projectId = projectId;
    this.nodeService = new NodeService(storage, projectId);
  }
  
  /**
   * 构建边索引
   * 
   * 为边建立索引以加速查询（需求 10.6）
   * 
   * @param edges 边列表
   * @returns 边索引
   */
  private buildEdgeIndex(edges: Edge[]): EdgeIndex {
    const bySource = new Map<string, Edge[]>();
    const byTarget = new Map<string, Edge[]>();
    
    for (const edge of edges) {
      // 按源节点索引
      if (!bySource.has(edge.from)) {
        bySource.set(edge.from, []);
      }
      bySource.get(edge.from)!.push(edge);
      
      // 按目标节点索引
      if (!byTarget.has(edge.to)) {
        byTarget.set(edge.to, []);
      }
      byTarget.get(edge.to)!.push(edge);
    }
    
    return { bySource, byTarget };
  }
  
  /**
   * 获取或构建边索引
   * 
   * @returns 边索引
   */
  private async getEdgeIndex(): Promise<EdgeIndex> {
    // 如果缓存存在，直接返回
    if (this.edgeIndexCache) {
      return this.edgeIndexCache;
    }
    
    // 加载图谱
    const graph = await this.storage.loadGraph(this.projectId);
    
    // 构建索引
    this.edgeIndexCache = this.buildEdgeIndex(graph.edges);
    
    return this.edgeIndexCache;
  }
  
  /**
   * 清除边索引缓存
   * 
   * 当图谱发生变化时应调用此方法
   */
  clearEdgeIndexCache(): void {
    this.edgeIndexCache = null;
  }
  
  /**
   * 查询节点详情
   * 
   * 验证需求: 1.6, 3.1, 10.6
   * 
   * @param id 节点 ID
   * @param options 查询选项
   * @returns 节点查询结果
   */
  async queryNode(id: string, options?: QueryNodeOptions): Promise<NodeQueryResult> {
    // 获取节点信息
    const node = await this.nodeService.getNode(id);
    
    if (!node) {
      throw new LogicMapError(
        ErrorCode.NODE_NOT_FOUND,
        `Node with ID "${id}" not found`,
        { id },
        'Check the node ID or create the node first'
      );
    }
    
    // 获取边索引
    const edgeIndex = await this.getEdgeIndex();
    
    // 获取入边（指向该节点的边）
    const incoming = edgeIndex.byTarget.get(id) || [];
    
    // 获取出边（从该节点出发的边）
    const outgoing = edgeIndex.bySource.get(id) || [];
    
    // 构建基础结果
    const result: NodeQueryResult = {
      node,
      incoming,
      outgoing
    };
    
    // 如果需要包含邻居节点
    if (options?.includeNeighbors) {
      const neighbors = await this.getNeighbors(id, incoming, outgoing);
      result.neighbors = neighbors;
    }
    
    return result;
  }
  
  /**
   * 获取邻居节点
   * 
   * @param nodeId 节点 ID
   * @param incoming 入边列表
   * @param outgoing 出边列表
   * @returns 邻居节点列表
   */
  private async getNeighbors(_nodeId: string, incoming: Edge[], outgoing: Edge[]): Promise<Node[]> {
    // 收集所有邻居节点的 ID
    const neighborIds = new Set<string>();
    
    // 从入边获取源节点
    for (const edge of incoming) {
      neighborIds.add(edge.from);
    }
    
    // 从出边获取目标节点
    for (const edge of outgoing) {
      neighborIds.add(edge.to);
    }
    
    // 获取所有邻居节点
    const neighbors: Node[] = [];
    for (const id of neighborIds) {
      const neighbor = await this.nodeService.getNode(id);
      if (neighbor) {
        neighbors.push(neighbor);
      }
    }
    
    return neighbors;
  }
  
  /**
   * 搜索节点
   * 
   * 复用 NodeService 的搜索功能（需求 1.7）
   * 
   * @param criteria 搜索条件
   * @returns 匹配的节点列表
   */
  async searchNodes(criteria: SearchCriteria): Promise<Node[]> {
    return this.nodeService.searchNodes(criteria);
  }
}
