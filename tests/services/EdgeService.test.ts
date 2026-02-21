/**
 * LogicMap MCP Server - Edge Service 单元测试
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { EdgeService } from '../../src/services/EdgeService.js';
import { NodeService } from '../../src/services/NodeService.js';
import { StorageManager } from '../../src/storage/StorageManager.js';
import { NodeType, EdgeType, ErrorCode } from '../../src/types/index.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('EdgeService', () => {
  let storage: StorageManager;
  let nodeService: NodeService;
  let edgeService: EdgeService;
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
      description: 'Test project for EdgeService'
    });
    
    // 创建服务实例
    nodeService = new NodeService(storage, projectId);
    edgeService = new EdgeService(storage, projectId);
    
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
    
    await nodeService.addNode({
      id: 'node-c',
      type: NodeType.CONCEPT,
      name: '节点 C',
      description: '测试节点 C'
    });
  });
  
  afterEach(async () => {
    // 清理测试目录
    try {
      await fs.rm(testDataRoot, { recursive: true, force: true });
    } catch {
      // 忽略清理错误
    }
  });
  
  describe('linkNodes', () => {
    it('应该成功建立关系', async () => {
      const edge = await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS,
        description: 'A 调用 B'
      });
      
      expect(edge.from).toBe('node-a');
      expect(edge.to).toBe('node-b');
      expect(edge.type).toBe(EdgeType.CALLS);
      expect(edge.description).toBe('A 调用 B');
    });
    
    it('应该支持 strength 参数', async () => {
      const edge = await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS,
        strength: 0.8
      });
      
      expect(edge.metadata?.strength).toBe(0.8);
    });
    
    it('应该支持自定义 metadata', async () => {
      const edge = await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS,
        metadata: { custom: 'value' }
      });
      
      expect(edge.metadata?.custom).toBe('value');
    });
    
    it('应该验证源节点存在（需求 2.1）', async () => {
      await expect(
        edgeService.linkNodes({
          from: 'non-existent',
          to: 'node-b',
          type: EdgeType.CALLS
        })
      ).rejects.toThrow();
      
      try {
        await edgeService.linkNodes({
          from: 'non-existent',
          to: 'node-b',
          type: EdgeType.CALLS
        });
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.INVALID_NODE_REFERENCE);
        expect(error.details.from).toBe('non-existent');
      }
    });
    
    it('应该验证目标节点存在（需求 2.1）', async () => {
      await expect(
        edgeService.linkNodes({
          from: 'node-a',
          to: 'non-existent',
          type: EdgeType.CALLS
        })
      ).rejects.toThrow();
      
      try {
        await edgeService.linkNodes({
          from: 'node-a',
          to: 'non-existent',
          type: EdgeType.CALLS
        });
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.INVALID_NODE_REFERENCE);
        expect(error.details.to).toBe('non-existent');
      }
    });
    
    it('应该拒绝自环（需求 2.2）', async () => {
      await expect(
        edgeService.linkNodes({
          from: 'node-a',
          to: 'node-a',
          type: EdgeType.CALLS
        })
      ).rejects.toThrow();
      
      try {
        await edgeService.linkNodes({
          from: 'node-a',
          to: 'node-a',
          type: EdgeType.CALLS
        });
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.SELF_LOOP_NOT_ALLOWED);
      }
    });
    
    it('应该验证边类型（需求 2.3）', async () => {
      await expect(
        edgeService.linkNodes({
          from: 'node-a',
          to: 'node-b',
          type: 'invalid-type' as any
        })
      ).rejects.toThrow();
      
      try {
        await edgeService.linkNodes({
          from: 'node-a',
          to: 'node-b',
          type: 'invalid-type' as any
        });
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.INVALID_EDGE_TYPE);
      }
    });
    
    it('应该验证 strength 范围', async () => {
      await expect(
        edgeService.linkNodes({
          from: 'node-a',
          to: 'node-b',
          type: EdgeType.DEPENDS,
          strength: 1.5
        })
      ).rejects.toThrow();
      
      await expect(
        edgeService.linkNodes({
          from: 'node-a',
          to: 'node-b',
          type: EdgeType.DEPENDS,
          strength: -0.1
        })
      ).rejects.toThrow();
    });
    
    it('应该允许相同节点之间的多条不同类型的边', async () => {
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      });
      
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS
      });
      
      const edges = await edgeService.getNodeEdges('node-a', 'outgoing');
      expect(edges.length).toBe(2);
    });
  });
  
  describe('unlinkNodes', () => {
    beforeEach(async () => {
      // 添加测试边
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      });
      
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS
      });
      
      await edgeService.linkNodes({
        from: 'node-b',
        to: 'node-c',
        type: EdgeType.CALLS
      });
    });
    
    it('应该成功删除指定类型的边', async () => {
      await edgeService.unlinkNodes('node-a', 'node-b', EdgeType.CALLS);
      
      const exists = await edgeService.edgeExists('node-a', 'node-b', EdgeType.CALLS);
      expect(exists).toBe(false);
      
      // 其他类型的边应该保留
      const dependsExists = await edgeService.edgeExists('node-a', 'node-b', EdgeType.DEPENDS);
      expect(dependsExists).toBe(true);
    });
    
    it('应该删除所有类型的边（如果不指定类型）', async () => {
      await edgeService.unlinkNodes('node-a', 'node-b');
      
      const exists = await edgeService.edgeExists('node-a', 'node-b');
      expect(exists).toBe(false);
    });
    
    it('应该保留源节点和目标节点不变（需求 2.4）', async () => {
      await edgeService.unlinkNodes('node-a', 'node-b');
      
      const nodeA = await nodeService.getNode('node-a');
      const nodeB = await nodeService.getNode('node-b');
      
      expect(nodeA).not.toBeNull();
      expect(nodeB).not.toBeNull();
    });
    
    it('应该拒绝不存在的边', async () => {
      await expect(
        edgeService.unlinkNodes('node-a', 'node-c')
      ).rejects.toThrow();
      
      try {
        await edgeService.unlinkNodes('node-a', 'node-c');
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.EDGE_NOT_FOUND);
      }
    });
    
    it('应该拒绝不存在的边类型', async () => {
      await expect(
        edgeService.unlinkNodes('node-a', 'node-b', EdgeType.IMPLEMENTS)
      ).rejects.toThrow();
      
      try {
        await edgeService.unlinkNodes('node-a', 'node-b', EdgeType.IMPLEMENTS);
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.EDGE_NOT_FOUND);
      }
    });
  });
  
  describe('getNodeEdges', () => {
    beforeEach(async () => {
      // 添加测试边
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      });
      
      await edgeService.linkNodes({
        from: 'node-b',
        to: 'node-c',
        type: EdgeType.DEPENDS
      });
      
      await edgeService.linkNodes({
        from: 'node-c',
        to: 'node-b',
        type: EdgeType.FLOWS_TO
      });
    });
    
    it('应该获取所有边（默认 both）', async () => {
      const edges = await edgeService.getNodeEdges('node-b');
      
      expect(edges.length).toBe(3);
    });
    
    it('应该获取入边（需求 2.5）', async () => {
      const edges = await edgeService.getNodeEdges('node-b', 'incoming');
      
      expect(edges.length).toBe(2);
      expect(edges.every(e => e.to === 'node-b')).toBe(true);
    });
    
    it('应该获取出边（需求 2.5）', async () => {
      const edges = await edgeService.getNodeEdges('node-b', 'outgoing');
      
      expect(edges.length).toBe(1);
      expect(edges.every(e => e.from === 'node-b')).toBe(true);
    });
    
    it('应该获取双向边（需求 2.5）', async () => {
      const edges = await edgeService.getNodeEdges('node-b', 'both');
      
      expect(edges.length).toBe(3);
    });
    
    it('应该对没有边的节点返回空数组', async () => {
      const edges = await edgeService.getNodeEdges('node-a', 'incoming');
      
      expect(edges.length).toBe(0);
    });
    
    it('应该拒绝不存在的节点', async () => {
      await expect(
        edgeService.getNodeEdges('non-existent')
      ).rejects.toThrow();
      
      try {
        await edgeService.getNodeEdges('non-existent');
      } catch (error: any) {
        expect(error.code).toBe(ErrorCode.NODE_NOT_FOUND);
      }
    });
  });
  
  describe('edgeExists', () => {
    beforeEach(async () => {
      // 添加测试边
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      });
      
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS
      });
    });
    
    it('应该检查指定类型的边是否存在（需求 2.6）', async () => {
      const exists = await edgeService.edgeExists('node-a', 'node-b', EdgeType.CALLS);
      expect(exists).toBe(true);
      
      const notExists = await edgeService.edgeExists('node-a', 'node-b', EdgeType.IMPLEMENTS);
      expect(notExists).toBe(false);
    });
    
    it('应该检查任意类型的边是否存在（需求 2.6）', async () => {
      const exists = await edgeService.edgeExists('node-a', 'node-b');
      expect(exists).toBe(true);
      
      const notExists = await edgeService.edgeExists('node-b', 'node-c');
      expect(notExists).toBe(false);
    });
    
    it('应该返回准确的布尔值（需求 2.6）', async () => {
      const result1 = await edgeService.edgeExists('node-a', 'node-b');
      expect(typeof result1).toBe('boolean');
      expect(result1).toBe(true);
      
      const result2 = await edgeService.edgeExists('node-b', 'node-a');
      expect(typeof result2).toBe('boolean');
      expect(result2).toBe(false);
    });
  });
});
