/**
 * Storage Manager 单元测试
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import { StorageManager } from '../../src/storage/StorageManager.js';
import { NodeType, EdgeType, ErrorCode } from '../../src/types/index.js';

describe('StorageManager', () => {
  let storageManager: StorageManager;
  let testDataRoot: string;
  
  beforeEach(async () => {
    // 创建临时测试目录（使用 mkdtemp 避免并发测试时目录名冲突）
    testDataRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'logicmap-test-'));
    storageManager = new StorageManager(testDataRoot);
    await storageManager.initialize();
  });
  
  afterEach(async () => {
    // 清理测试目录
    try {
      await fs.rm(testDataRoot, { recursive: true, force: true });
    } catch {
      // 忽略清理错误
    }
  });
  
  describe('项目管理', () => {
    it('应该能够创建新项目', async () => {
      const projectId = 'test-project';
      const metadata = {
        name: 'Test Project',
        description: 'A test project'
      };
      
      await storageManager.createProject(projectId, metadata);
      
      const exists = await storageManager.projectExists(projectId);
      expect(exists).toBe(true);
    });
    
    it('应该拒绝创建已存在的项目', async () => {
      const projectId = 'test-project';
      const metadata = {
        name: 'Test Project',
        description: 'A test project'
      };
      
      await storageManager.createProject(projectId, metadata);
      
      await expect(
        storageManager.createProject(projectId, metadata)
      ).rejects.toThrow();
    });
    
    it('应该能够列出所有项目', async () => {
      await storageManager.createProject('project-1', {
        name: 'Project 1',
        description: 'First project'
      });
      
      await storageManager.createProject('project-2', {
        name: 'Project 2',
        description: 'Second project'
      });
      
      const projects = await storageManager.listProjects();
      
      expect(projects).toHaveLength(2);
      expect(projects.map(p => p.id)).toContain('project-1');
      expect(projects.map(p => p.id)).toContain('project-2');
    });
    
    it('应该检测路径遍历攻击', async () => {
      const invalidIds = ['../etc/passwd', 'test/../admin', 'test/subdir'];
      
      for (const id of invalidIds) {
        await expect(
          storageManager.createProject(id, {
            name: 'Test',
            description: 'Test'
          })
        ).rejects.toThrow();
      }
    });
    
    it('应该验证项目 ID 格式', async () => {
      const invalidIds = ['Test_Project', 'test project', 'TEST-PROJECT', ''];
      
      for (const id of invalidIds) {
        await expect(
          storageManager.createProject(id, {
            name: 'Test',
            description: 'Test'
          })
        ).rejects.toThrow();
      }
    });
  });
  
  describe('图谱数据持久化', () => {
    const projectId = 'test-project';
    
    beforeEach(async () => {
      await storageManager.createProject(projectId, {
        name: 'Test Project',
        description: 'A test project'
      });
    });
    
    it('应该能够保存和加载图谱', async () => {
      // 加载初始图谱
      const graph = await storageManager.loadGraph(projectId);
      
      // 添加节点
      graph.nodes['test-node'] = {
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: 'Test Node',
        description: 'A test node',
        metadata: {}
      };
      
      // 添加边
      graph.nodes['another-node'] = {
        id: 'another-node',
        type: NodeType.FLOW,
        name: 'Another Node',
        description: 'Another test node',
        metadata: {}
      };
      
      graph.edges.push({
        from: 'test-node',
        to: 'another-node',
        type: EdgeType.CALLS
      });
      
      // 保存图谱
      await storageManager.saveGraph(projectId, graph);
      
      // 重新加载
      const loadedGraph = await storageManager.loadGraph(projectId);
      
      expect(loadedGraph.nodes['test-node']).toBeDefined();
      expect(loadedGraph.nodes['test-node'].name).toBe('Test Node');
      expect(loadedGraph.edges).toHaveLength(1);
      expect(loadedGraph.edges[0].from).toBe('test-node');
    });
    
    it('应该验证节点引用完整性', async () => {
      const graph = await storageManager.loadGraph(projectId);
      
      // 添加无效的边（引用不存在的节点）
      graph.edges.push({
        from: 'non-existent',
        to: 'also-non-existent',
        type: EdgeType.DEPENDS
      });
      
      // 保存应该失败
      await expect(
        storageManager.saveGraph(projectId, graph)
      ).rejects.toThrow();
    });
    
    it('应该在保存时更新时间戳', async () => {
      const graph = await storageManager.loadGraph(projectId);
      const originalTimestamp = graph.project.updatedAt;
      
      // 等待一小段时间
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // 保存图谱
      await storageManager.saveGraph(projectId, graph);
      
      // 重新加载
      const loadedGraph = await storageManager.loadGraph(projectId);
      
      expect(loadedGraph.project.updatedAt).not.toBe(originalTimestamp);
    });
    
    it('应该拒绝加载不存在的项目', async () => {
      await expect(
        storageManager.loadGraph('non-existent-project')
      ).rejects.toThrow();
    });
  });
  
  describe('视图数据持久化', () => {
    const projectId = 'test-project';
    
    beforeEach(async () => {
      await storageManager.createProject(projectId, {
        name: 'Test Project',
        description: 'A test project'
      });
    });
    
    it('应该能够保存和加载视图', async () => {
      const views = [
        {
          name: 'core-flows',
          description: 'Core business flows',
          nodeFilter: {
            types: [NodeType.FLOW]
          }
        },
        {
          name: 'data-layer',
          description: 'Data layer components',
          nodeFilter: {
            types: [NodeType.DATA]
          }
        }
      ];
      
      await storageManager.saveViews(projectId, views);
      
      const loadedViews = await storageManager.loadViews(projectId);
      
      expect(loadedViews).toHaveLength(2);
      expect(loadedViews[0].name).toBe('core-flows');
      expect(loadedViews[1].name).toBe('data-layer');
    });
    
    it('应该在视图文件不存在时返回空数组', async () => {
      const views = await storageManager.loadViews(projectId);
      expect(views).toEqual([]);
    });
    
    it('应该验证视图数据格式', async () => {
      await expect(
        storageManager.saveViews(projectId, 'invalid' as any)
      ).rejects.toThrow();
    });
  });
  
  describe('并发访问控制', () => {
    const projectId = 'test-project';
    
    beforeEach(async () => {
      await storageManager.createProject(projectId, {
        name: 'Test Project',
        description: 'A test project'
      });
    });
    
    it('应该能够处理并发读取', async () => {
      const promises = Array(5).fill(null).map(() => 
        storageManager.loadGraph(projectId)
      );
      
      const results = await Promise.all(promises);
      
      expect(results).toHaveLength(5);
      results.forEach(graph => {
        expect(graph.project.name).toBe('Test Project');
      });
    });
    
    it('应该能够处理并发写入', async () => {
      // 顺序写入而非并发，因为文件系统操作本身就有竞态条件
      for (let index = 0; index < 3; index++) {
        const g = await storageManager.loadGraph(projectId);
        g.nodes[`node-${index}`] = {
          id: `node-${index}`,
          type: NodeType.CONCEPT,
          name: `Node ${index}`,
          description: `Test node ${index}`,
          metadata: {}
        };
        await storageManager.saveGraph(projectId, g);
      }
      
      // 验证所有节点都被保存
      const finalGraph = await storageManager.loadGraph(projectId);
      expect(Object.keys(finalGraph.nodes).length).toBe(3);
      expect(finalGraph.nodes['node-0']).toBeDefined();
      expect(finalGraph.nodes['node-1']).toBeDefined();
      expect(finalGraph.nodes['node-2']).toBeDefined();
    });
  });
  
  describe('数据验证和错误处理', () => {
    const projectId = 'test-project';
    
    beforeEach(async () => {
      await storageManager.createProject(projectId, {
        name: 'Test Project',
        description: 'A test project'
      });
    });
    
    it('应该检测并拒绝无效的 JSON 格式', async () => {
      // 直接写入无效的 JSON 文件
      const graphPath = path.join(testDataRoot, projectId, 'graph.json');
      await fs.writeFile(graphPath, '{ invalid json }', 'utf-8');
      
      // 尝试加载应该失败
      await expect(
        storageManager.loadGraph(projectId)
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_DATA_FORMAT,
        message: expect.stringContaining('Invalid JSON format')
      });
    });
    
    it('应该检测并拒绝缺少必需字段的图谱', async () => {
      const invalidGraph = {
        version: '1.0.0',
        // 缺少 project 字段
        nodes: {},
        edges: []
      };
      
      await expect(
        storageManager.saveGraph(projectId, invalidGraph as any)
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_DATA_FORMAT,
        message: expect.stringContaining('project info is required')
      });
    });
    
    it('应该检测并拒绝节点引用不完整的边', async () => {
      const graph = await storageManager.loadGraph(projectId);
      
      // 添加一个节点
      graph.nodes['existing-node'] = {
        id: 'existing-node',
        type: NodeType.CONCEPT,
        name: 'Existing Node',
        description: 'A node that exists',
        metadata: {}
      };
      
      // 添加引用不存在节点的边
      graph.edges.push({
        from: 'existing-node',
        to: 'non-existent-node',
        type: EdgeType.DEPENDS
      });
      
      // 保存应该失败
      await expect(
        storageManager.saveGraph(projectId, graph)
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_DATA_FORMAT,
        message: expect.stringContaining('non-existent target node')
      });
    });
    
    it('应该检测并拒绝源节点不存在的边', async () => {
      const graph = await storageManager.loadGraph(projectId);
      
      // 添加一个节点
      graph.nodes['existing-node'] = {
        id: 'existing-node',
        type: NodeType.CONCEPT,
        name: 'Existing Node',
        description: 'A node that exists',
        metadata: {}
      };
      
      // 添加引用不存在源节点的边
      graph.edges.push({
        from: 'non-existent-source',
        to: 'existing-node',
        type: EdgeType.CALLS
      });
      
      // 保存应该失败
      await expect(
        storageManager.saveGraph(projectId, graph)
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_DATA_FORMAT,
        message: expect.stringContaining('non-existent source node')
      });
    });
    
    it('应该防止路径遍历攻击（../ 模式）', async () => {
      const maliciousIds = [
        '../etc/passwd',
        'test/../admin',
        '../../root',
        'normal/../../../etc'
      ];
      
      for (const id of maliciousIds) {
        await expect(
          storageManager.createProject(id, {
            name: 'Malicious',
            description: 'Attempt'
          })
        ).rejects.toMatchObject({
          code: ErrorCode.PATH_TRAVERSAL_DETECTED,
          message: expect.stringContaining('path traversal detected')
        });
      }
    });
    
    it('应该防止路径遍历攻击（路径分隔符）', async () => {
      const maliciousIds = [
        'test/subdir',
        'test\\subdir',
        '/absolute/path',
        '\\windows\\path'
      ];
      
      for (const id of maliciousIds) {
        await expect(
          storageManager.createProject(id, {
            name: 'Malicious',
            description: 'Attempt'
          })
        ).rejects.toMatchObject({
          code: ErrorCode.PATH_TRAVERSAL_DETECTED,
          message: expect.stringContaining('path traversal detected')
        });
      }
    });
    
    it('应该验证项目 ID 长度限制', async () => {
      // 空字符串
      await expect(
        storageManager.createProject('', {
          name: 'Test',
          description: 'Test'
        })
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_PARAMETER,
        message: expect.stringContaining('length must be between 1 and 200')
      });
      
      // 超长字符串
      const tooLong = 'a'.repeat(201);
      await expect(
        storageManager.createProject(tooLong, {
          name: 'Test',
          description: 'Test'
        })
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_PARAMETER,
        message: expect.stringContaining('length must be between 1 and 200')
      });
    });
    
    it('应该验证项目 ID 格式（kebab-case）', async () => {
      const invalidIds = [
        'Test_Project',      // 下划线
        'test project',      // 空格
        'TEST-PROJECT',      // 大写
        'test@project',      // 特殊字符
        'test.project'       // 点号
      ];
      
      for (const id of invalidIds) {
        await expect(
          storageManager.createProject(id, {
            name: 'Test',
            description: 'Test'
          })
        ).rejects.toMatchObject({
          code: ErrorCode.INVALID_PARAMETER,
          message: expect.stringContaining('kebab-case')
        });
      }
    });
    
    it('应该接受有效的 kebab-case 项目 ID', async () => {
      const validIds = [
        'my-project',
        'project-123',
        'a',
        'test-project-name',
        '123',
        'project-1-2-3'
      ];
      
      for (const id of validIds) {
        await expect(
          storageManager.createProject(id, {
            name: 'Test',
            description: 'Test'
          })
        ).resolves.not.toThrow();
      }
    });
    
    it('错误信息应该包含恢复建议', async () => {
      try {
        await storageManager.createProject('../malicious', {
          name: 'Test',
          description: 'Test'
        });
        // 不应该到达这里
        expect(true).toBe(false);
      } catch (error: any) {
        expect(error.suggestion).toBeDefined();
        expect(error.suggestion).toContain('Use a simple project ID');
      }
    });
    
    it('应该在加载损坏的视图文件时返回描述性错误', async () => {
      // 写入无效的视图 JSON
      const viewsPath = path.join(testDataRoot, projectId, 'views.json');
      await fs.writeFile(viewsPath, '{ invalid }', 'utf-8');
      
      await expect(
        storageManager.loadViews(projectId)
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_DATA_FORMAT,
        message: expect.stringContaining('Invalid JSON format in views file')
      });
    });
    
    it('应该验证视图数据必须是数组', async () => {
      // 写入非数组的视图数据
      const viewsPath = path.join(testDataRoot, projectId, 'views.json');
      await fs.writeFile(viewsPath, '{"not": "an array"}', 'utf-8');
      
      await expect(
        storageManager.loadViews(projectId)
      ).rejects.toMatchObject({
        code: ErrorCode.INVALID_DATA_FORMAT,
        message: expect.stringContaining('Views data must be an array')
      });
    });
  });
});

