/**
 * JSON Schema 验证器测试
 */

import { describe, it, expect } from 'vitest';
import { validateToolParams, validators } from '../../src/schemas/index.js';
import { NodeType, EdgeType } from '../../src/types/index.js';

describe('JSON Schema 验证器', () => {
  describe('add_node 参数验证', () => {
    it('应该接受有效的节点参数', () => {
      const params = {
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: '测试节点',
        description: '这是一个测试节点'
      };
      
      const result = validateToolParams('addNode', params);
      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });
    
    it('应该拒绝缺少必需字段的参数', () => {
      const params = {
        id: 'test-node',
        type: NodeType.CONCEPT
        // 缺少 name 和 description
      };
      
      const result = validateToolParams('addNode', params);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors!.length).toBeGreaterThan(0);
    });
    
    it('应该拒绝无效的节点类型', () => {
      const params = {
        id: 'test-node',
        type: 'invalid-type',
        name: '测试节点',
        description: '这是一个测试节点'
      };
      
      const result = validateToolParams('addNode', params);
      expect(result.valid).toBe(false);
    });
    
    it('应该拒绝过长的字符串', () => {
      const params = {
        id: 'test-node',
        type: NodeType.CONCEPT,
        name: 'a'.repeat(1000), // 超过 maxLength: 500
        description: '这是一个测试节点'
      };
      
      const result = validateToolParams('addNode', params);
      expect(result.valid).toBe(false);
    });
    
    it('应该接受可选的 files 和 tags', () => {
      const params = {
        id: 'test-node',
        type: NodeType.MODULE,
        name: '测试模块',
        description: '这是一个测试模块',
        files: ['src/index.ts', 'src/utils.ts'],
        tags: ['core', 'important']
      };
      
      const result = validateToolParams('addNode', params);
      expect(result.valid).toBe(true);
    });
  });
  
  describe('link_nodes 参数验证', () => {
    it('应该接受有效的边参数', () => {
      const params = {
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.CALLS
      };
      
      const result = validateToolParams('linkNodes', params);
      expect(result.valid).toBe(true);
    });
    
    it('应该拒绝无效的边类型', () => {
      const params = {
        from: 'node-a',
        to: 'node-b',
        type: 'invalid-type'
      };
      
      const result = validateToolParams('linkNodes', params);
      expect(result.valid).toBe(false);
    });
    
    it('应该验证 strength 范围', () => {
      const params = {
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS,
        strength: 1.5 // 超过最大值 1
      };
      
      const result = validateToolParams('linkNodes', params);
      expect(result.valid).toBe(false);
    });
    
    it('应该接受有效的 strength 值', () => {
      const params = {
        from: 'node-a',
        to: 'node-b',
        type: EdgeType.DEPENDS,
        strength: 0.8
      };
      
      const result = validateToolParams('linkNodes', params);
      expect(result.valid).toBe(true);
    });
  });
  
  describe('search_nodes 参数验证', () => {
    it('应该接受空的搜索条件', () => {
      const params = {};
      
      const result = validateToolParams('searchNodes', params);
      expect(result.valid).toBe(true);
    });
    
    it('应该接受部分搜索条件', () => {
      const params = {
        query: '测试',
        types: [NodeType.CONCEPT, NodeType.FLOW]
      };
      
      const result = validateToolParams('searchNodes', params);
      expect(result.valid).toBe(true);
    });
    
    it('应该验证 limit 范围', () => {
      const params = {
        limit: 2000 // 超过最大值 1000
      };
      
      const result = validateToolParams('searchNodes', params);
      expect(result.valid).toBe(false);
    });
  });
  
  describe('query_path 参数验证', () => {
    it('应该接受有效的路径查询参数', () => {
      const params = {
        from: 'node-a',
        to: 'node-b',
        maxDepth: 5
      };
      
      const result = validateToolParams('queryPath', params);
      expect(result.valid).toBe(true);
    });
    
    it('应该验证 maxDepth 范围', () => {
      const params = {
        from: 'node-a',
        to: 'node-b',
        maxDepth: 20 // 超过最大值 10
      };
      
      const result = validateToolParams('queryPath', params);
      expect(result.valid).toBe(false);
    });
    
    it('应该接受边类型过滤', () => {
      const params = {
        from: 'node-a',
        to: 'node-b',
        edgeTypes: [EdgeType.CALLS, EdgeType.DEPENDS]
      };
      
      const result = validateToolParams('queryPath', params);
      expect(result.valid).toBe(true);
    });
  });
  
  describe('create_view 参数验证', () => {
    it('应该接受有效的视图参数', () => {
      const params = {
        name: 'core-flow',
        description: '核心流程视图',
        nodeFilter: {
          types: [NodeType.FLOW]
        }
      };
      
      const result = validateToolParams('createView', params);
      expect(result.valid).toBe(true);
    });
    
    it('应该拒绝缺少必需字段的参数', () => {
      const params = {
        name: 'test-view'
        // 缺少 description
      };
      
      const result = validateToolParams('createView', params);
      expect(result.valid).toBe(false);
    });
    
    it('应该接受同时包含节点和边过滤器', () => {
      const params = {
        name: 'filtered-view',
        description: '过滤视图',
        nodeFilter: {
          types: [NodeType.CONCEPT],
          tags: ['core']
        },
        edgeFilter: {
          types: [EdgeType.CALLS]
        }
      };
      
      const result = validateToolParams('createView', params);
      expect(result.valid).toBe(true);
    });
  });
  
  describe('未知工具验证', () => {
    it('应该拒绝未知的工具名称', () => {
      const result = validateToolParams('unknownTool', {});
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Unknown tool: unknownTool');
    });
  });
  
  describe('验证器编译', () => {
    it('应该编译所有验证器', () => {
      expect(validators.addNode).toBeDefined();
      expect(validators.updateNode).toBeDefined();
      expect(validators.removeNode).toBeDefined();
      expect(validators.linkNodes).toBeDefined();
      expect(validators.unlinkNodes).toBeDefined();
      expect(validators.queryNode).toBeDefined();
      expect(validators.searchNodes).toBeDefined();
      expect(validators.queryPath).toBeDefined();
      expect(validators.queryImpact).toBeDefined();
      expect(validators.createView).toBeDefined();
      expect(validators.updateView).toBeDefined();
      expect(validators.queryView).toBeDefined();
      expect(validators.listViews).toBeDefined();
    });
  });
});
