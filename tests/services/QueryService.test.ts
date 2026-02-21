/**
 * LogicMap MCP Server - Query Service 单元测试
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { QueryService } from '../../src/services/QueryService.js';
import { NodeService } from '../../src/services/NodeService.js';
import { EdgeService } from '../../src/services/EdgeService.js';
import { StorageManager } from '../../src/storage/StorageManager.js';
import { NodeType, EdgeType } from '../../src/types/index.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('QueryService', () => {
  let storage: StorageManager;
  let queryService: QueryService;
  let nodeService: NodeService;
  let edgeService: EdgeService;
  let testDir: string;
  const projectId = 'test-query-project';
  
  beforeEach(async () => {
    // 创建临时测试目录（使用 mkdtemp 避免并发测试时目录名冲突）
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'logicmap-test-'));
    
    // 初始化服务
    storage = new StorageManager(testDir);
    await storage.createProject(projectId, {
      name: 'Test Query Project',
      description: 'Project for testing query service'
    });
    
    queryService = new QueryService(storage, projectId);
    nodeService = new NodeService(storage, projectId);
    edgeService = new EdgeService(storage, projectId);
  });
  
  afterEach(async () => {
    // 清理测试目录
    await fs.rm(testDir, { recursive: true, force: true });
  });
  
  describe('queryNode', () => {
    it('应该返回节点的完整信息，包括入边和出边', async () => {
      // 创建测试节点
      await nodeService.addNode({
        id: 'node-a',
        type: NodeType.CONCEPT,
        name: 'Node A',
        description: 'Test node A'
      });
      
      await nodeService.addNode({
        id: 'node-b',
        type: NodeType.CONCEPT,
        name: 'Node B',
        description: 'Test node B'
      });
      
      await nodeService.addNode({
        id: 'node-c',
        type: NodeType.CONCEPT,
        name: 'Node C',
        description: 'Test node C'
      });
      
      // 创建边：A -> B, C -> B
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      });
      
      await edgeService.linkNodes({
        from: 'node-c',
        to: 'node-b',
        type: EdgeType.DEPENDS
      });
      
      // 查询节点 B
      const result = await queryService.queryNode('node-b');
      
      // 验证结果
      expect(result.node.id).toBe('node-b');
      expect(result.node.name).toBe('Node B');
      expect(result.incoming).toHaveLength(2);
      expect(result.outgoing).toHaveLength(0);
      
      // 验证入边
      const incomingIds = result.incoming.map(e => e.from).sort();
      expect(incomingIds).toEqual(['node-a', 'node-c']);
    });
    
    it('应该在节点不存在时抛出错误', async () => {
      await expect(
        queryService.queryNode('non-existent')
      ).rejects.toThrow('Node with ID "non-existent" not found');
    });
    
    it('应该支持包含邻居节点选项', async () => {
      // 创建测试节点
      await nodeService.addNode({
        id: 'center',
        type: NodeType.CONCEPT,
        name: 'Center Node',
        description: 'Center node'
      });
      
      await nodeService.addNode({
        id: 'neighbor-1',
        type: NodeType.CONCEPT,
        name: 'Neighbor 1',
        description: 'Neighbor node 1'
      });
      
      await nodeService.addNode({
        id: 'neighbor-2',
        type: NodeType.CONCEPT,
        name: 'Neighbor 2',
        description: 'Neighbor node 2'
      });
      
      // 创建边
      await edgeService.linkNodes({
        from: 'center',
        to: 'neighbor-1',
        type: EdgeType.CALLS
      });
      
      await edgeService.linkNodes({
        from: 'neighbor-2',
        to: 'center',
        type: EdgeType.DEPENDS
      });
      
      // 查询节点，包含邻居
      const result = await queryService.queryNode('center', {
        includeNeighbors: true
      });
      
      // 验证邻居节点
      expect(result.neighbors).toBeDefined();
      expect(result.neighbors).toHaveLength(2);
      
      const neighborIds = result.neighbors!.map(n => n.id).sort();
      expect(neighborIds).toEqual(['neighbor-1', 'neighbor-2']);
    });
    
    it('应该正确处理没有边的节点', async () => {
      // 创建孤立节点
      await nodeService.addNode({
        id: 'isolated',
        type: NodeType.CONCEPT,
        name: 'Isolated Node',
        description: 'Node with no edges'
      });
      
      // 查询节点
      const result = await queryService.queryNode('isolated');
      
      // 验证结果
      expect(result.node.id).toBe('isolated');
      expect(result.incoming).toHaveLength(0);
      expect(result.outgoing).toHaveLength(0);
    });
    
    it('应该使用边索引加速查询', async () => {
      // 创建多个节点和边
      const nodeCount = 10;
      for (let i = 0; i < nodeCount; i++) {
        await nodeService.addNode({
          id: `node-${i}`,
          type: NodeType.CONCEPT,
          name: `Node ${i}`,
          description: `Test node ${i}`
        });
      }
      
      // 创建边：所有节点都指向 node-0
      for (let i = 1; i < nodeCount; i++) {
        await edgeService.linkNodes({
          from: `node-${i}`,
          to: 'node-0',
          type: EdgeType.DEPENDS
        });
      }
      
      // 第一次查询（构建索引）
      const start1 = Date.now();
      const result1 = await queryService.queryNode('node-0');
      const time1 = Date.now() - start1;
      
      // 第二次查询（使用缓存的索引）
      const start2 = Date.now();
      const result2 = await queryService.queryNode('node-0');
      const time2 = Date.now() - start2;
      
      // 验证结果一致
      expect(result1.incoming).toHaveLength(nodeCount - 1);
      expect(result2.incoming).toHaveLength(nodeCount - 1);
      
      // 第二次查询应该更快（使用了缓存）
      // 注意：这个测试可能在快速机器上不稳定，仅作为性能参考
      console.log(`First query: ${time1}ms, Second query: ${time2}ms`);
    });
  });
  
  describe('searchNodes', () => {
    beforeEach(async () => {
      // 创建测试数据
      await nodeService.addNode({
        id: 'auth-module',
        type: NodeType.MODULE,
        name: 'Authentication Module',
        description: 'Handles user authentication',
        tags: ['core', 'security']
      });
      
      await nodeService.addNode({
        id: 'user-service',
        type: NodeType.COMPONENT,
        name: 'User Service',
        description: 'Manages user data',
        tags: ['core']
      });
      
      await nodeService.addNode({
        id: 'payment-api',
        type: NodeType.EXTERNAL,
        name: 'Payment API',
        description: 'External payment gateway',
        tags: ['external']
      });
    });
    
    it('应该按类型搜索节点', async () => {
      const results = await queryService.searchNodes({
        types: [NodeType.MODULE]
      });
      
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('auth-module');
    });
    
    it('应该按标签搜索节点', async () => {
      const results = await queryService.searchNodes({
        tags: ['core']
      });
      
      expect(results).toHaveLength(2);
      const ids = results.map(n => n.id).sort();
      expect(ids).toEqual(['auth-module', 'user-service']);
    });
    
    it('应该按文本内容搜索节点', async () => {
      const results = await queryService.searchNodes({
        query: 'authentication'
      });
      
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('auth-module');
    });
    
    it('应该支持组合搜索条件', async () => {
      const results = await queryService.searchNodes({
        types: [NodeType.MODULE, NodeType.COMPONENT],
        tags: ['core']
      });
      
      expect(results).toHaveLength(2);
    });
    
    it('应该返回空数组当没有匹配结果时', async () => {
      const results = await queryService.searchNodes({
        query: 'non-existent-term'
      });
      
      expect(results).toHaveLength(0);
    });
  });
  
  describe('边索引缓存', () => {
    it('应该在清除缓存后重新构建索引', async () => {
      // 创建节点和边
      await nodeService.addNode({
        id: 'node-a',
        type: NodeType.CONCEPT,
        name: 'Node A',
        description: 'Test node A'
      });
      
      await nodeService.addNode({
        id: 'node-b',
        type: NodeType.CONCEPT,
        name: 'Node B',
        description: 'Test node B'
      });
      
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      });
      
      // 第一次查询（构建索引）
      const result1 = await queryService.queryNode('node-b');
      expect(result1.incoming).toHaveLength(1);
      
      // 清除缓存
      queryService.clearEdgeIndexCache();
      
      // 添加新边
      await nodeService.addNode({
        id: 'node-c',
        type: NodeType.CONCEPT,
        name: 'Node C',
        description: 'Test node C'
      });
      
      await edgeService.linkNodes({
        from: 'node-c',
        to: 'node-b',
        type: EdgeType.DEPENDS
      });
      
      // 第二次查询（重新构建索引）
      const result2 = await queryService.queryNode('node-b');
      expect(result2.incoming).toHaveLength(2);
    });
  });
});
