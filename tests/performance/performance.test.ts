import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NodeService } from '../../src/services/NodeService';
import { EdgeService } from '../../src/services/EdgeService';
import { QueryService } from '../../src/services/QueryService';
import { StorageManager } from '../../src/storage/StorageManager';
import { NodeType, EdgeType } from '../../src/types';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

/**
 * 性能测试套件
 * 
 * 验证需求:
 * - 10.1: 节点/边操作 <10ms
 * - 10.4: 搜索查询 <50ms（1000 节点）
 * - 10.5: 使用字典结构实现 O(1) 查找
 * - 10.6: 使用索引结构加速边查找
 */

describe('性能测试', () => {
  let storage: StorageManager;
  let nodeService: NodeService;
  let edgeService: EdgeService;
  let queryService: QueryService;
  let testDataRoot: string;
  const projectId = 'perf-test';

  beforeEach(async () => {
    // 创建临时测试目录
    testDataRoot = path.join(os.tmpdir(), `logicmap-perf-${Date.now()}`);
    storage = new StorageManager(testDataRoot);
    await storage.initialize();
    
    // 创建测试项目
    await storage.createProject(projectId, {
      name: 'Performance Test',
      description: 'Performance testing project'
    });

    nodeService = new NodeService(storage, projectId);
    edgeService = new EdgeService(storage, projectId);
    queryService = new QueryService(storage, projectId);
  });

  afterEach(async () => {
    // 清理测试目录
    try {
      await fs.rm(testDataRoot, { recursive: true, force: true });
    } catch {
      // 忽略清理错误
    }
  });

  describe('节点操作性能 (<10ms)', () => {
    it('应在 10ms 内完成单个节点添加操作', async () => {
      const start = performance.now();
      
      await nodeService.addNode({
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: 'Test Node',
        description: 'A test node',
      });
      
      const duration = performance.now() - start;
      expect(duration).toBeLessThan(10);
    });

    it('应在 10ms 内完成节点查询操作', async () => {
      // 准备：添加节点
      await nodeService.addNode({
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: 'Test Node',
        description: 'A test node',
      });

      const start = performance.now();
      const node = await nodeService.getNode('test-node');
      const duration = performance.now() - start;

      expect(node).toBeDefined();
      expect(duration).toBeLessThan(10);
    });

    it('应在 10ms 内完成节点更新操作', async () => {
      // 准备：添加节点
      await nodeService.addNode({
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: 'Test Node',
        description: 'A test node',
      });

      const start = performance.now();
      await nodeService.updateNode('test-node', {
        description: 'Updated description',
      });
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(10);
    });

    it('应在 10ms 内完成节点删除操作', async () => {
      // 准备：添加节点
      await nodeService.addNode({
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: 'Test Node',
        description: 'A test node',
      });

      const start = performance.now();
      await nodeService.removeNode('test-node');
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(10);
    });
  });

  describe('边操作性能 (<10ms)', () => {
    beforeEach(async () => {
      // 准备：添加两个节点
      await nodeService.addNode({
        id: 'node-a',
        type: NodeType.CONCEPT,
        name: 'Node A',
        description: 'First node',
      });
      await nodeService.addNode({
        id: 'node-b',
        type: NodeType.CONCEPT,
        name: 'Node B',
        description: 'Second node',
      });
    });

    it('应在 10ms 内完成边添加操作', async () => {
      const start = performance.now();
      
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS,
      });
      
      const duration = performance.now() - start;
      expect(duration).toBeLessThan(10);
    });

    it('应在 10ms 内完成边查询操作', async () => {
      // 准备：添加边
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS,
      });

      const start = performance.now();
      const edges = await edgeService.getNodeEdges('node-a', 'outgoing');
      const duration = performance.now() - start;

      expect(edges.length).toBe(1);
      expect(duration).toBeLessThan(10);
    });

    it('应在 10ms 内完成边存在性检查', async () => {
      // 准备：添加边
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS,
      });

      const start = performance.now();
      const exists = await edgeService.edgeExists('node-a', 'node-b');
      const duration = performance.now() - start;

      expect(exists).toBe(true);
      expect(duration).toBeLessThan(10);
    });

    it('应在 10ms 内完成边删除操作', async () => {
      // 准备：添加边
      await edgeService.linkNodes({
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS,
      });

      const start = performance.now();
      await edgeService.unlinkNodes('node-a', 'node-b');
      const duration = performance.now() - start;

      expect(duration).toBeLessThan(10);
    });
  });

  describe('搜索查询性能 (<50ms，1000 节点)', () => {
    beforeEach(async () => {
      // 准备：创建 1000 个节点
      for (let i = 0; i < 1000; i++) {
        const nodeType = i % 6 === 0 ? NodeType.CONCEPT :
                        i % 6 === 1 ? NodeType.FLOW :
                        i % 6 === 2 ? NodeType.MODULE :
                        i % 6 === 3 ? NodeType.COMPONENT :
                        i % 6 === 4 ? NodeType.DATA :
                        NodeType.EXTERNAL;

        const tags = i % 3 === 0 ? ['core'] :
                    i % 3 === 1 ? ['legacy'] :
                    ['external'];

        await nodeService.addNode({
          id: `node-${i}`,
          type: nodeType,
          name: `Node ${i}`,
          description: `Description for node ${i}`,
          tags,
        });
      }
    });

    it('应在 50ms 内完成按类型搜索（1000 节点）', async () => {
      const start = performance.now();
      
      const results = await nodeService.searchNodes({
        types: [NodeType.CONCEPT],
      });
      
      const duration = performance.now() - start;
      
      expect(results.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(50);
    });

    it('应在 50ms 内完成按标签搜索（1000 节点）', async () => {
      const start = performance.now();
      
      const results = await nodeService.searchNodes({
        tags: ['core'],
      });
      
      const duration = performance.now() - start;
      
      expect(results.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(50);
    });

    it('应在 50ms 内完成文本搜索（1000 节点）', async () => {
      const start = performance.now();
      
      const results = await nodeService.searchNodes({
        query: 'node 500',
      });
      
      const duration = performance.now() - start;
      
      expect(results.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(50);
    });

    it('应在 50ms 内完成组合条件搜索（1000 节点）', async () => {
      const start = performance.now();
      
      const results = await nodeService.searchNodes({
        types: [NodeType.CONCEPT, NodeType.FLOW],
        tags: ['core'],
        query: 'node',
      });
      
      const duration = performance.now() - start;
      
      expect(results.length).toBeGreaterThan(0);
      expect(duration).toBeLessThan(50);
    });
  });

  describe('数据结构优化验证', () => {
    it('应使用字典结构存储节点（O(1) 查找）', async () => {
      // 添加多个节点
      for (let i = 0; i < 100; i++) {
        await nodeService.addNode({
          id: `node-${i}`,
          type: NodeType.CONCEPT,
          name: `Node ${i}`,
          description: `Description ${i}`,
        });
      }

      // 加载图谱验证数据结构
      const graph = await storage.loadGraph(projectId);
      
      // 验证节点存储在字典中
      expect(graph.nodes).toBeTypeOf('object');
      expect(Array.isArray(graph.nodes)).toBe(false);

      // 验证可以直接通过 ID 访问（O(1)）
      const node = graph.nodes['node-50'];
      expect(node).toBeDefined();
      expect(node.id).toBe('node-50');
    });

    it('应使用边索引加速查询', async () => {
      // 添加节点和边
      for (let i = 0; i < 100; i++) {
        await nodeService.addNode({
          id: `node-${i}`,
          type: NodeType.CONCEPT,
          name: `Node ${i}`,
          description: `Description ${i}`,
        });
      }

      // 创建边：每个节点连接到下一个节点
      for (let i = 0; i < 99; i++) {
        await edgeService.linkNodes({
          from: `node-${i}`,
          to: `node-${i + 1}`,
          type: EdgeType.DEPENDS,
        });
      }

      // 测试边查询性能（应该使用索引）
      const start = performance.now();
      const edges = await edgeService.getNodeEdges('node-50', 'outgoing');
      const duration = performance.now() - start;

      expect(edges.length).toBe(1);
      expect(duration).toBeLessThan(1); // 使用索引应该非常快
    });
  });

  describe('大规模数据性能测试', () => {
    it('应在合理时间内处理 1000 节点和 2000 边的图谱', async () => {
      const startSetup = performance.now();

      // 创建 1000 个节点
      for (let i = 0; i < 1000; i++) {
        await nodeService.addNode({
          id: `node-${i}`,
          type: NodeType.CONCEPT,
          name: `Node ${i}`,
          description: `Description ${i}`,
        });
      }

      // 创建 2000 条边
      for (let i = 0; i < 2000; i++) {
        const from = `node-${Math.floor(Math.random() * 1000)}`;
        const to = `node-${Math.floor(Math.random() * 1000)}`;
        
        if (from !== to && !(await edgeService.edgeExists(from, to))) {
          await edgeService.linkNodes({
            from,
            to,
            type: EdgeType.DEPENDS,
          });
        }
      }

      const setupDuration = performance.now() - startSetup;
      
      // 验证数据创建在合理时间内完成（<10秒，考虑文件 I/O）
      expect(setupDuration).toBeLessThan(10000);

      // 测试查询性能
      const startQuery = performance.now();
      const node = await nodeService.getNode('node-500');
      const queryDuration = performance.now() - startQuery;

      expect(node).toBeDefined();
      expect(queryDuration).toBeLessThan(10);

      // 测试边查询性能
      const startEdgeQuery = performance.now();
      const edges = await edgeService.getNodeEdges('node-500', 'both');
      const edgeQueryDuration = performance.now() - startEdgeQuery;

      expect(edgeQueryDuration).toBeLessThan(10);
    });
  });

  describe('性能回归测试', () => {
    it('节点操作性能不应随图谱大小线性增长', async () => {
      const sizes = [100, 500, 1000];
      const durations: number[] = [];

      for (const size of sizes) {
        // 创建新项目
        const testProjectId = `perf-regression-${size}`;
        await storage.createProject(testProjectId, {
          name: `Test ${size}`,
          description: `Test project with ${size} nodes`
        });

        const testNodeService = new NodeService(storage, testProjectId);

        // 填充节点
        for (let i = 0; i < size; i++) {
          await testNodeService.addNode({
            id: `node-${i}`,
            type: NodeType.CONCEPT,
            name: `Node ${i}`,
            description: `Description ${i}`,
          });
        }

        // 测试查询性能
        const start = performance.now();
        await testNodeService.getNode(`node-${Math.floor(size / 2)}`);
        const duration = performance.now() - start;
        durations.push(duration);
      }

      // 验证性能保持稳定（考虑文件 I/O 影响）
      // 1000 节点的查询时间不应显著大于 100 节点（允许 3 倍差异）
      expect(durations[2]).toBeLessThan(durations[0] * 3);
    });
  });
});
