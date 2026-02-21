/**
 * LogicMap MCP Server - MCP Server Handler 测试
 * 
 * 验证任务 8.2：所有 MVP 工具已正确注册并配置 JSON Schema 验证
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MCPServerHandler } from '../../src/mcp/MCPServerHandler.js';
import { validators, getToolSchema } from '../../src/schemas/index.js';
import { NodeType, EdgeType } from '../../src/types/index.js';

describe('MCPServerHandler - MVP Tools Registration', () => {
  let handler: MCPServerHandler;
  
  beforeEach(() => {
    // 创建 MCP Server Handler 实例
    handler = new MCPServerHandler({
      name: 'test-server',
      version: '1.0.0',
      dataDirectory: '.test-data',
      defaultProjectId: 'test-project'
    });
    
    // 注册 MVP 工具
    handler.registerMVPTools();
  });
  
  describe('工具注册验证', () => {
    it('应该注册所有 11 个工具（7 个 MVP + 4 个项目管理）', () => {
      const tools = (handler as any).tools;
      expect(tools).toHaveLength(11);
    });
    
    it('应该注册 addNode 工具', () => {
      const tools = (handler as any).tools;
      const addNodeTool = tools.find((t: any) => t.name === 'addNode');
      
      expect(addNodeTool).toBeDefined();
      expect(addNodeTool.description).toBe('Add a new node to the knowledge graph');
      expect(addNodeTool.inputSchema).toBeDefined();
    });
    
    it('应该注册 updateNode 工具', () => {
      const tools = (handler as any).tools;
      const updateNodeTool = tools.find((t: any) => t.name === 'updateNode');
      
      expect(updateNodeTool).toBeDefined();
      expect(updateNodeTool.description).toBe('Update an existing node in the knowledge graph');
      expect(updateNodeTool.inputSchema).toBeDefined();
    });
    
    it('应该注册 removeNode 工具', () => {
      const tools = (handler as any).tools;
      const removeNodeTool = tools.find((t: any) => t.name === 'removeNode');
      
      expect(removeNodeTool).toBeDefined();
      expect(removeNodeTool.description).toBe('Remove a node from the knowledge graph');
      expect(removeNodeTool.inputSchema).toBeDefined();
    });
    
    it('应该注册 linkNodes 工具', () => {
      const tools = (handler as any).tools;
      const linkNodesTool = tools.find((t: any) => t.name === 'linkNodes');
      
      expect(linkNodesTool).toBeDefined();
      expect(linkNodesTool.description).toBe('Create a relationship between two nodes');
      expect(linkNodesTool.inputSchema).toBeDefined();
    });
    
    it('应该注册 unlinkNodes 工具', () => {
      const tools = (handler as any).tools;
      const unlinkNodesTool = tools.find((t: any) => t.name === 'unlinkNodes');
      
      expect(unlinkNodesTool).toBeDefined();
      expect(unlinkNodesTool.description).toBe('Remove a relationship between two nodes');
      expect(unlinkNodesTool.inputSchema).toBeDefined();
    });
    
    it('应该注册 queryNode 工具', () => {
      const tools = (handler as any).tools;
      const queryNodeTool = tools.find((t: any) => t.name === 'queryNode');
      
      expect(queryNodeTool).toBeDefined();
      expect(queryNodeTool.description).toBe('Query a node and its relationships');
      expect(queryNodeTool.inputSchema).toBeDefined();
    });
    
    it('应该注册 searchNodes 工具', () => {
      const tools = (handler as any).tools;
      const searchNodesTool = tools.find((t: any) => t.name === 'searchNodes');
      
      expect(searchNodesTool).toBeDefined();
      expect(searchNodesTool.description).toBe('Search nodes by criteria');
      expect(searchNodesTool.inputSchema).toBeDefined();
    });
  });
  
  describe('JSON Schema 验证 - addNode', () => {
    it('应该验证有效的 addNode 参数', () => {
      const validParams = {
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: 'Test Node',
        description: 'A test node'
      };
      
      const validator = validators.addNode;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
    
    it('应该拒绝缺少必需字段的 addNode 参数', () => {
      const invalidParams = {
        id: 'test-node',
        type: NodeType.CONCEPT
        // 缺少 name 和 description
      };
      
      const validator = validators.addNode;
      const valid = validator(invalidParams);
      
      expect(valid).toBe(false);
      expect(validator.errors).toBeDefined();
    });
    
    it('应该拒绝无效节点类型', () => {
      const invalidParams = {
        id: 'test-node',
        type: 'invalid-type',
        name: 'Test Node',
        description: 'A test node'
      };
      
      const validator = validators.addNode;
      const valid = validator(invalidParams);
      
      expect(valid).toBe(false);
    });
  });
  
  describe('JSON Schema 验证 - updateNode', () => {
    it('应该验证有效的 updateNode 参数', () => {
      const validParams = {
        id: 'test-node',
        name: 'Updated Name'
      };
      
      const validator = validators.updateNode;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
    
    it('应该拒绝缺少 id 的 updateNode 参数', () => {
      const invalidParams = {
        name: 'Updated Name'
      };
      
      const validator = validators.updateNode;
      const valid = validator(invalidParams);
      
      expect(valid).toBe(false);
    });
  });
  
  describe('JSON Schema 验证 - removeNode', () => {
    it('应该验证有效的 removeNode 参数', () => {
      const validParams = {
        id: 'test-node',
        cascade: true
      };
      
      const validator = validators.removeNode;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
    
    it('应该使用默认的 cascade 值', () => {
      const params = {
        id: 'test-node'
      };
      
      const validator = validators.removeNode;
      const valid = validator(params);
      
      expect(valid).toBe(true);
      expect(params).toHaveProperty('cascade', true);
    });
  });
  
  describe('JSON Schema 验证 - linkNodes', () => {
    it('应该验证有效的 linkNodes 参数', () => {
      const validParams = {
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      };
      
      const validator = validators.linkNodes;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
    
    it('应该拒绝缺少必需字段的 linkNodes 参数', () => {
      const invalidParams = {
        from: 'node-a'
        // 缺少 to 和 type
      };
      
      const validator = validators.linkNodes;
      const valid = validator(invalidParams);
      
      expect(valid).toBe(false);
    });
    
    it('应该拒绝无效的边类型', () => {
      const invalidParams = {
        from: 'node-a',
        to: 'node-b',
        type: 'invalid-type'
      };
      
      const validator = validators.linkNodes;
      const valid = validator(invalidParams);
      
      expect(valid).toBe(false);
    });
    
    it('应该验证 strength 在 0-1 范围内', () => {
      const invalidParams = {
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS,
        strength: 1.5
      };
      
      const validator = validators.linkNodes;
      const valid = validator(invalidParams);
      
      expect(valid).toBe(false);
    });
  });
  
  describe('JSON Schema 验证 - unlinkNodes', () => {
    it('应该验证有效的 unlinkNodes 参数', () => {
      const validParams = {
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      };
      
      const validator = validators.unlinkNodes;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
    
    it('应该允许省略 type 参数', () => {
      const validParams = {
        from: 'node-a',
        to: 'node-b'
      };
      
      const validator = validators.unlinkNodes;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
  });
  
  describe('JSON Schema 验证 - queryNode', () => {
    it('应该验证有效的 queryNode 参数', () => {
      const validParams = {
        id: 'test-node',
        includeNeighbors: true,
        depth: 2
      };
      
      const validator = validators.queryNode;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
    
    it('应该使用默认值', () => {
      const params = {
        id: 'test-node'
      };
      
      const validator = validators.queryNode;
      const valid = validator(params);
      
      expect(valid).toBe(true);
      expect(params).toHaveProperty('includeNeighbors', false);
      expect(params).toHaveProperty('depth', 1);
    });
    
    it('应该限制 depth 的最大值', () => {
      const invalidParams = {
        id: 'test-node',
        depth: 10
      };
      
      const validator = validators.queryNode;
      const valid = validator(invalidParams);
      
      expect(valid).toBe(false);
    });
  });
  
  describe('JSON Schema 验证 - searchNodes', () => {
    it('应该验证有效的 searchNodes 参数', () => {
      const validParams = {
        query: 'test',
        types: [NodeType.CONCEPT, NodeType.FLOW],
        tags: ['core'],
        limit: 50
      };
      
      const validator = validators.searchNodes;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
    
    it('应该允许空的搜索条件', () => {
      const validParams = {};
      
      const validator = validators.searchNodes;
      const valid = validator(validParams);
      
      expect(valid).toBe(true);
    });
    
    it('应该使用默认的 limit 值', () => {
      const params = {
        query: 'test'
      };
      
      const validator = validators.searchNodes;
      const valid = validator(params);
      
      expect(valid).toBe(true);
      expect(params).toHaveProperty('limit', 100);
    });
    
    it('应该限制 limit 的最大值', () => {
      const invalidParams = {
        limit: 2000
      };
      
      const validator = validators.searchNodes;
      const valid = validator(invalidParams);
      
      expect(valid).toBe(false);
    });
  });
  
  describe('getToolSchema 辅助函数', () => {
    it('应该返回所有 MVP 工具的 Schema', () => {
      const mvpTools = [
        'addNode',
        'updateNode',
        'removeNode',
        'linkNodes',
        'unlinkNodes',
        'queryNode',
        'searchNodes'
      ];
      
      mvpTools.forEach(toolName => {
        const schema = getToolSchema(toolName);
        expect(schema).toBeDefined();
        expect(schema.type).toBe('object');
        expect(schema.properties).toBeDefined();
      });
    });
    
    it('应该对未知工具返回 null', () => {
      const schema = getToolSchema('unknownTool');
      expect(schema).toBeNull();
    });
  });
});
