#!/usr/bin/env node

/**
 * LogicMap MCP Server - Main Entry Point
 * 
 * 主入口文件，负责：
 * - 初始化所有服务
 * - 启动 MCP 服务器
 * - 配置日志和错误处理
 * 
 * 验证需求: 7.1, 12.5
 */

import { MCPServerHandler } from './mcp/MCPServerHandler.js';

/**
 * 主函数
 * 
 * 创建并启动 MCP 服务器
 */
async function main(): Promise<void> {
  try {
    // 创建 MCP Server Handler 实例（需求 7.1）
    const server = new MCPServerHandler({
      name: 'logicmap-mcp-server',
      version: '0.1.0',
      defaultProjectId: 'default'
    });
    
    // 启动服务器（需求 7.1）
    await server.start();
    
    // 处理进程退出信号
    process.on('SIGINT', async () => {
      console.error('Received SIGINT, shutting down gracefully...');
      await server.close();
      process.exit(0);
    });
    
    process.on('SIGTERM', async () => {
      console.error('Received SIGTERM, shutting down gracefully...');
      await server.close();
      process.exit(0);
    });
    
  } catch (error) {
    // 错误处理（需求 12.5）
    console.error('Failed to start LogicMap MCP Server:', error);
    process.exit(1);
  }
}

// 启动服务器
main();
