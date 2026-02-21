/**
 * LogicMap MCP Server - Node Service 单元测试
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NodeService } from '../../src/services/NodeService.js';
import { StorageManager } from '../../src/storage/StorageManager.js';
import { NodeType, ErrorCode } from '../../src/types/index.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('NodeService', () => {
  let storage: StorageManager;
  let nodeService: NodeService;
  let testDataRoot: string;
  const projectId = 'test-project';
  
  beforeEach(async () => {
    // 创建临时测试目录（使用 mkdtemp 避免并发测试时目录名冲突）
    testDataRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'logicmap-test-'));
    storage = new StorageManager(testDataRoot);
    await storage.initialize();
    
    // 创建测试项目
    await storage.createProject(projectId, {
      name: 'Test Project',
      description: 'Test project for NodeService'
    });
    
    // 创建 NodeService 实例
    nodeService = new NodeService(storage, projectId);
  });
  
  afterEach(async () => {
    // 清理测试目录
    try {
      await fs.rm(testDataRoot, { recursive: true, force: true });
    } catch {
      // 忽略清理错误
    }
  });
  
  describe('addNode', () => {
    it('应该成功添加节点', async () => {
      const params = {
        id: 'user-auth',
        type: NodeType.FLOW,
        name: '用户认证',
        description: '处理用户登录和认证流程',
        tags: ['核心', '安全'],
        files: ['src/auth/login.ts']
      };
      
      const node = await nodeService.addNode(params);
      
      expect(node.id).toBe('user-auth');
      expect(node.type).toBe(NodeType.FLOW);
      expect(node.name).toBe('用户认证');
      expect(node.description).toBe('处理用户登录和认证流程');
      expect(node.metadata.tags).toEqual(['核心', '安全']);
      expect(node.files).toEqual(['src/auth/login.ts']);
    });
    
    it('应该拒绝重复的节点 ID（需求 1.1）', async () => {
      const params = {
        id: 'user-auth',
        type: NodeType.FLOW,
        name: '用户认证',
        description: '处理用户登录和认证流程'
      };
      
      // 第一次添加成功
      await nodeService.addNode(params);
      
      // 第二次添加应该失败
      await expect(nodeService.addNode(params)).rejects.toThrow();
      
      try {
        await nodeService.addNode(params);
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.NODE_ID_EXISTS);
        expect(error.details.id).toBe('user-auth');
      }
    });
    
    it('应该验证节点类型（需求 1.2）', async () => {
      const params = {
        id: 'test-node',
        type: 'invalid-type' as any,
        name: '测试节点',
        description: '测试描述'
      };
      
      await expect(nodeService.addNode(params)).rejects.toThrow();
      
      try {
        await nodeService.addNode(params);
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.INVALID_NODE_TYPE);
      }
    });
    
    it('应该要求非空的名称（需求 1.3）', async () => {
      const params = {
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: '   ',
        description: '测试描述'
      };
      
      await expect(nodeService.addNode(params)).rejects.toThrow();
      
      try {
        await nodeService.addNode(params);
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.INVALID_NODE_DATA);
      }
    });
    
    it('应该要求非空的描述（需求 1.3）', async () => {
      const params = {
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: '测试节点',
        description: ''
      };
      
      await expect(nodeService.addNode(params)).rejects.toThrow();
      
      try {
        await nodeService.addNode(params);
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.INVALID_NODE_DATA);
      }
    });
  });
  
  describe('updateNode', () => {
    beforeEach(async () => {
      // 添加测试节点
      await nodeService.addNode({
        id: 'user-auth',
        type: NodeType.FLOW,
        name: '用户认证',
        description: '处理用户登录和认证流程',
        tags: ['核心']
      });
    });
    
    it('应该成功更新节点', async () => {
      const updated = await nodeService.updateNode('user-auth', {
        name: '用户认证流程',
        description: '处理用户登录、注册和认证流程',
        metadata: { tags: ['核心', '安全'] }
      });
      
      expect(updated.id).toBe('user-auth');
      expect(updated.name).toBe('用户认证流程');
      expect(updated.description).toBe('处理用户登录、注册和认证流程');
      expect(updated.metadata.tags).toEqual(['核心', '安全']);
    });
    
    it('应该保持节点 ID 不变（需求 1.4）', async () => {
      const updated = await nodeService.updateNode('user-auth', {
        name: '新名称'
      });
      
      expect(updated.id).toBe('user-auth');
    });
    
    it('应该保持节点类型不变', async () => {
      const updated = await nodeService.updateNode('user-auth', {
        name: '新名称'
      });
      
      expect(updated.type).toBe(NodeType.FLOW);
    });
    
    it('应该拒绝不存在的节点', async () => {
      await expect(
        nodeService.updateNode('non-existent', { name: '新名称' })
      ).rejects.toThrow();
      
      try {
        await nodeService.updateNode('non-existent', { name: '新名称' });
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.NODE_NOT_FOUND);
      }
    });
    
    it('应该拒绝空名称', async () => {
      await expect(
        nodeService.updateNode('user-auth', { name: '  ' })
      ).rejects.toThrow();
      
      try {
        await nodeService.updateNode('user-auth', { name: '  ' });
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.INVALID_NODE_DATA);
      }
    });
  });
  
  describe('removeNode', () => {
    beforeEach(async () => {
      // 添加测试节点
      await nodeService.addNode({
        id: 'node-a',
        type: NodeType.CONCEPT,
        name: '节点 A',
        description: '测试节点 A'
      });
      
      await nodeService.addNode({
        id: 'node-b',
        type: NodeType.CONCEPT,
        name: '节点 B',
        description: '测试节点 B'
      });
    });
    
    it('应该成功删除节点', async () => {
      await nodeService.removeNode('node-a');
      
      const node = await nodeService.getNode('node-a');
      expect(node).toBeNull();
    });
    
    it('应该级联删除相关的边（需求 1.5）', async () => {
      // 手动添加边
      const graph = await storage.loadGraph(projectId);
      graph.edges.push({
        from: 'node-a',
        to: 'node-b',
        type: 'calls' as any
      });
      await storage.saveGraph(projectId, graph);
      
      // 删除节点 A
      await nodeService.removeNode('node-a', true);
      
      // 验证边也被删除
      const updatedGraph = await storage.loadGraph(projectId);
      expect(updatedGraph.edges.length).toBe(0);
    });
    
    it('应该拒绝不存在的节点', async () => {
      await expect(nodeService.removeNode('non-existent')).rejects.toThrow();
      
      try {
        await nodeService.removeNode('non-existent');
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.NODE_NOT_FOUND);
      }
    });
  });
  
  describe('getNode', () => {
    beforeEach(async () => {
      await nodeService.addNode({
        id: 'user-auth',
        type: NodeType.FLOW,
        name: '用户认证',
        description: '处理用户登录和认证流程',
        tags: ['核心'],
        metadata: { owner: 'team-a' }
      });
    });
    
    it('应该返回节点的完整信息（需求 1.6）', async () => {
      const node = await nodeService.getNode('user-auth');
      
      expect(node).not.toBeNull();
      expect(node!.id).toBe('user-auth');
      expect(node!.type).toBe(NodeType.FLOW);
      expect(node!.name).toBe('用户认证');
      expect(node!.description).toBe('处理用户登录和认证流程');
      expect(node!.metadata.tags).toEqual(['核心']);
      expect(node!.metadata.owner).toBe('team-a');
    });
    
    it('应该对不存在的节点返回 null', async () => {
      const node = await nodeService.getNode('non-existent');
      expect(node).toBeNull();
    });
  });
  
  describe('searchNodes', () => {
    beforeEach(async () => {
      // 添加多个测试节点
      await nodeService.addNode({
        id: 'user-auth',
        type: NodeType.FLOW,
        name: '用户认证',
        description: '处理用户登录和认证流程',
        tags: ['核心', '安全'],
        files: ['src/auth/login.ts']
      });
      
      await nodeService.addNode({
        id: 'user-profile',
        type: NodeType.COMPONENT,
        name: '用户资料',
        description: '显示和编辑用户资料',
        tags: ['UI'],
        files: ['src/components/Profile.tsx']
      });
      
      await nodeService.addNode({
        id: 'payment-flow',
        type: NodeType.FLOW,
        name: '支付流程',
        description: '处理用户支付和订单',
        tags: ['核心', '支付']
      });
    });
    
    it('应该按类型过滤（需求 1.7）', async () => {
      const results = await nodeService.searchNodes({
        types: [NodeType.FLOW]
      });
      
      expect(results.length).toBe(2);
      expect(results.every(n => n.type === NodeType.FLOW)).toBe(true);
    });
    
    it('应该按标签过滤（需求 1.7）', async () => {
      const results = await nodeService.searchNodes({
        tags: ['核心']
      });
      
      expect(results.length).toBe(2);
      expect(results.every(n => n.metadata.tags?.includes('核心'))).toBe(true);
    });
    
    it('应该按文件路径过滤（需求 1.7）', async () => {
      const results = await nodeService.searchNodes({
        files: ['src/auth/login.ts']
      });
      
      expect(results.length).toBe(1);
      expect(results[0].id).toBe('user-auth');
    });
    
    it('应该按文本内容搜索（需求 1.7）', async () => {
      const results = await nodeService.searchNodes({
        query: '用户'
      });
      
      expect(results.length).toBe(3);
    });
    
    it('应该支持组合过滤', async () => {
      const results = await nodeService.searchNodes({
        types: [NodeType.FLOW],
        tags: ['核心']
      });
      
      expect(results.length).toBe(2);
    });
    
    it('应该限制结果数量', async () => {
      const results = await nodeService.searchNodes({
        limit: 2
      });
      
      expect(results.length).toBe(2);
    });
    
    it('应该返回空数组如果没有匹配', async () => {
      const results = await nodeService.searchNodes({
        query: 'non-existent-query-xyz'
      });
      
      expect(results.length).toBe(0);
    });
  });
});
