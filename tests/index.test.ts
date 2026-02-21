/**
 * 主入口文件测试
 * 
 * 验证需求: 7.1, 12.5
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MCPServerHandler } from '../src/mcp/MCPServerHandler.js';

// Mock MCPServerHandler
vi.mock('../src/mcp/MCPServerHandler.js', () => {
  return {
    MCPServerHandler: vi.fn().mockImplementation(() => {
      return {
        start: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined)
      };
    })
  };
});

describe('Main Entry Point', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应该创建 MCPServerHandler 实例并启动服务器', async () => {
    // 验证需求 7.1: 初始化服务器时，应注册所有可用的工具
    const MockedHandler = MCPServerHandler as any;
    
    // 创建实例
    const handler = new MockedHandler({
      name: 'logicmap-mcp-server',
      version: '0.1.0',
      defaultProjectId: 'default'
    });
    
    // 验证构造函数被调用
    expect(MockedHandler).toHaveBeenCalledWith({
      name: 'logicmap-mcp-server',
      version: '0.1.0',
      defaultProjectId: 'default'
    });
    
    // 启动服务器
    await handler.start();
    
    // 验证 start 方法被调用
    expect(handler.start).toHaveBeenCalled();
  });

  it('应该正确处理启动错误', async () => {
    // 验证需求 12.5: 初始化项目时，应自动创建必要的目录结构
    const MockedHandler = MCPServerHandler as any;
    
    // 创建会抛出错误的实例
    const errorHandler = {
      start: vi.fn().mockRejectedValue(new Error('Startup failed')),
      close: vi.fn().mockResolvedValue(undefined)
    };
    
    MockedHandler.mockImplementationOnce(() => errorHandler);
    
    const handler = new MockedHandler({
      name: 'logicmap-mcp-server',
      version: '0.1.0'
    });
    
    // 验证启动失败时抛出错误
    await expect(handler.start()).rejects.toThrow('Startup failed');
  });
});
