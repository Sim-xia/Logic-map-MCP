/**
 * LogicMap MCP Server - MCP Server Handler
 * 
 * 负责 MCP 协议通信，包括：
 * - 初始化 MCP 服务器
 * - 注册所有 MCP 工具
 * - 路由请求到对应的服务
 * - 统一错误处理和响应格式化
 * 
 * 验证需求: 7.1, 7.2, 7.5, 7.6
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool
} from '@modelcontextprotocol/sdk/types.js';
import {
  MCPToolResponse,
  LogicMapError,
  ErrorCode
} from '../types/index.js';
import { StorageManager } from '../storage/StorageManager.js';
import { NodeService } from '../services/NodeService.js';
import { EdgeService } from '../services/EdgeService.js';
import { QueryService } from '../services/QueryService.js';
import { validateToolParams, getToolSchema } from '../schemas/index.js';

/**
 * MCP 工具处理器类型
 */
type ToolHandler = (params: any) => Promise<any>;

/**
 * 服务器配置接口
 */
export interface ServerConfig {
  /** 服务器名称 */
  name: string;
  
  /** 服务器版本 */
  version: string;
  
  /** 数据目录（可选，默认为 ~/.logicmap/projects/） */
  dataDirectory?: string;
  
  /** 默认项目 ID（可选，默认为 'default'） */
  defaultProjectId?: string;
}

/**
 * MCP Server Handler 类
 * 
 * 处理 MCP 协议通信和工具调用
 */
export class MCPServerHandler {
  /** MCP Server 实例 */
  private server: Server;
  
  /** Storage Manager 实例 */
  private storage: StorageManager;
  
  /** 当前项目 ID */
  private projectId: string;
  
  /** 工具处理器映射 */
  private toolHandlers: Map<string, ToolHandler>;
  
  /** 工具定义列表 */
  private tools: Tool[];
  
  /**
   * 构造函数
   * 
   * @param config 服务器配置
   */
  constructor(config: ServerConfig) {
    // 初始化 MCP Server（需求 7.1）
    this.server = new Server(
      {
        name: config.name,
        version: config.version
      },
      {
        capabilities: {
          tools: {}
        }
      }
    );
    
    // 初始化 Storage Manager
    this.storage = new StorageManager(config.dataDirectory);
    
    // 设置默认项目 ID
    this.projectId = config.defaultProjectId || 'default';
    
    // 初始化工具处理器映射
    this.toolHandlers = new Map();
    
    // 初始化工具定义列表
    this.tools = [];
    
    // 设置请求处理器
    this.setupRequestHandlers();
  }
  
  /**
   * 设置请求处理器
   * 
   * 验证需求: 7.2, 7.5
   */
  private setupRequestHandlers(): void {
    // 处理工具列表请求（需求 7.2）
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: this.tools
      };
    });
    
    // 处理工具调用请求（需求 7.5）
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      return this.handleToolCall(request.params.name, request.params.arguments || {});
    });
  }
  
  /**
   * 注册工具
   * 
   * 验证需求: 7.2, 7.4
   * 
   * @param name 工具名称
   * @param description 工具描述
   * @param handler 工具处理器
   */
  registerTool(name: string, description: string, handler: ToolHandler): void {
    // 获取工具的 JSON Schema（需求 7.4）
    const inputSchema = getToolSchema(name);
    
    if (!inputSchema) {
      throw new Error(`No schema found for tool: ${name}`);
    }
    
    // 创建工具定义（需求 7.2）
    const tool: Tool = {
      name,
      description,
      inputSchema
    };
    
    // 添加到工具列表
    this.tools.push(tool);
    
    // 注册处理器
    this.toolHandlers.set(name, handler);
  }
  
  /**
   * 处理工具调用
   * 
   * 验证需求: 7.3, 7.5
   * 
   * @param toolName 工具名称
   * @param params 工具参数
   * @returns MCP 格式的工具响应
   */
  private async handleToolCall(toolName: string, params: any): Promise<{ content: Array<{ type: string; text: string }> }> {
    try {
      // 验证工具是否存在
      const handler = this.toolHandlers.get(toolName);
      if (!handler) {
        throw new LogicMapError(
          ErrorCode.INVALID_PARAMETER,
          `Unknown tool: ${toolName}`,
          { toolName },
          'Check the tool name and try again'
        );
      }
      
      // 验证输入参数（需求 7.3）
      const validation = validateToolParams(toolName, params);
      if (!validation.valid) {
        throw new LogicMapError(
          ErrorCode.VALIDATION_ERROR,
          'Invalid tool parameters',
          { toolName, errors: validation.errors },
          'Check the parameter format and try again'
        );
      }

      // 可选调试日志：用于排查 projectId 等参数在验证/传输过程中是否丢失
      if (process.env.LOGICMAP_DEBUG) {
        console.error(
          `[LogicMap][tool] ${toolName} projectId=${params?.projectId ?? '(default)'}`
        );
      }
      
      // 调用工具处理器
      const result = await handler(params);
      
      // 返回 MCP 格式的成功响应（需求 7.5）
      const response: MCPToolResponse = {
        success: true,
        data: result
      };
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(response, null, 2)
          }
        ]
      };
      
    } catch (error) {
      // 错误处理（需求 7.5）
      let errorResponse: MCPToolResponse;
      
      if (error instanceof LogicMapError) {
        errorResponse = {
          success: false,
          error: {
            code: error.code,
            message: error.message,
            details: error.details,
            suggestion: error.suggestion
          }
        };
      } else {
        // 未知错误
        errorResponse = {
          success: false,
          error: {
            code: ErrorCode.INTERNAL_ERROR,
            message: (error as Error).message || 'An unexpected error occurred',
            details: { error: String(error) },
            suggestion: 'Please try again or contact support'
          }
        };
      }
      
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(errorResponse, null, 2)
          }
        ]
      };
    }
  }
  
  /**
   * 注册所有 MVP 工具
   * 
   * 注册节点管理、边管理和基础查询工具
   */
  registerMVPTools(): void {
    // 注册项目管理工具
    this.registerProjectManagementTools();
    
    // 注册节点和边管理工具
    this.registerNodeAndEdgeTools();
  }
  
  /**
   * 注册项目管理工具
   */
  private registerProjectManagementTools(): void {
    // 注册 create_project 工具
    this.registerTool(
      'createProject',
      'Create a new project with metadata',
      async (params) => {
        const { name, description, workspacePath } = params;
        
        // 生成项目 ID（基于名称和工作区路径的组合）
        const projectId = this.generateProjectId(name, workspacePath);
        
        await this.storage.createProject(projectId, { name, description, workspacePath });
        
        return {
          success: true,
          projectId,
          message: `Project ${projectId} created successfully`
        };
      }
    );
    
    // 注册 update_project 工具
    this.registerTool(
      'updateProject',
      'Update project metadata',
      async (params) => {
        const { id, ...updates } = params;
        
        await this.storage.updateProjectInfo(id, updates);
        
        return {
          success: true,
          message: `Project ${id} updated successfully`
        };
      }
    );
    
    // 注册 delete_project 工具
    this.registerTool(
      'deleteProject',
      'Delete a project',
      async (params) => {
        await this.storage.deleteProject(params.id);
        
        return {
          success: true,
          message: `Project ${params.id} deleted successfully`
        };
      }
    );
    
    // 注册 list_projects 工具
    this.registerTool(
      'listProjects',
      'List all projects',
      async () => {
        const projects = await this.storage.listProjects();
        
        return {
          success: true,
          projects
        };
      }
    );
  }
  
  /**
   * 生成项目 ID
   * 
   * 基于项目名称和工作区路径生成唯一的 kebab-case ID
   * 
   * @param name 项目名称
   * @param workspacePath 工作区路径
   * @returns 项目 ID
   */
  private generateProjectId(name: string, workspacePath: string): string {
    // 将名称转换为 kebab-case
    const nameSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    
    // 从工作区路径提取最后一个目录名
    const pathParts = workspacePath.split(/[/\\]/).filter(p => p.length > 0);
    const workspaceSlug = pathParts[pathParts.length - 1]
      ?.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'workspace';
    
    // 生成时间戳后缀（使用短格式）
    const timestamp = Date.now().toString(36).slice(-6);
    
    // 组合生成 ID: name-workspace-timestamp
    return `${nameSlug}-${workspaceSlug}-${timestamp}`;
  }
  
  /**
   * 注册节点和边管理工具
   */
  private registerNodeAndEdgeTools(): void {
    // 注册 add_node 工具
    this.registerTool(
      'addNode',
      'Add a new node to the knowledge graph',
      async (params) => {
        const projectId = params.projectId || this.projectId;
        const nodeService = new NodeService(this.storage, projectId);
        
        const { projectId: _, ...nodeParams } = params;
        return nodeService.addNode(nodeParams);
      }
    );
    
    // 注册 update_node 工具
    this.registerTool(
      'updateNode',
      'Update an existing node in the knowledge graph',
      async (params) => {
        const projectId = params.projectId || this.projectId;
        const nodeService = new NodeService(this.storage, projectId);
        
        const { id, projectId: _, ...updates } = params;
        return nodeService.updateNode(id, updates);
      }
    );
    
    // 注册 remove_node 工具
    this.registerTool(
      'removeNode',
      'Remove a node from the knowledge graph',
      async (params) => {
        const projectId = params.projectId || this.projectId;
        const nodeService = new NodeService(this.storage, projectId);
        
        await nodeService.removeNode(params.id, params.cascade);
        return { success: true, message: `Node ${params.id} removed` };
      }
    );
    
    // 注册 link_nodes 工具
    this.registerTool(
      'linkNodes',
      'Create a relationship between two nodes',
      async (params) => {
        const projectId = params.projectId || this.projectId;
        const edgeService = new EdgeService(this.storage, projectId);
        
        const { projectId: _, ...linkParams } = params;
        return edgeService.linkNodes(linkParams);
      }
    );
    
    // 注册 unlink_nodes 工具
    this.registerTool(
      'unlinkNodes',
      'Remove a relationship between two nodes',
      async (params) => {
        const projectId = params.projectId || this.projectId;
        const edgeService = new EdgeService(this.storage, projectId);
        
        await edgeService.unlinkNodes(params.from, params.to, params.type);
        return { success: true, message: `Edge from ${params.from} to ${params.to} removed` };
      }
    );
    
    // 注册 query_node 工具
    this.registerTool(
      'queryNode',
      'Query a node and its relationships',
      async (params) => {
        const projectId = params.projectId || this.projectId;
        const queryService = new QueryService(this.storage, projectId);
        
        return queryService.queryNode(params.id, params);
      }
    );
    
    // 注册 search_nodes 工具
    this.registerTool(
      'searchNodes',
      'Search nodes by criteria',
      async (params) => {
        const projectId = params.projectId || this.projectId;
        const queryService = new QueryService(this.storage, projectId);
        
        const { projectId: _, ...searchParams } = params;
        return queryService.searchNodes(searchParams);
      }
    );
  }
  
  /**
   * 启动服务器
   * 
   * 验证需求: 7.1, 7.6
   */
  async start(): Promise<void> {
    try {
      // 初始化存储（需求 7.1）
      await this.storage.initialize();
      
      // 确保默认项目存在
      if (!(await this.storage.projectExists(this.projectId))) {
        await this.storage.createProject(this.projectId, {
          name: 'Default Project',
          description: 'Default LogicMap project',
          workspacePath: process.cwd()
        });
      }
      
      // 注册所有 MVP 工具
      this.registerMVPTools();
      
      // 连接到 stdio 传输（需求 7.6）
      const transport = new StdioServerTransport();
      await this.server.connect(transport);
      
      // 服务器已启动
      console.error('LogicMap MCP Server started successfully');
      
    } catch (error) {
      console.error('Failed to start server:', error);
      throw error;
    }
  }
  
  /**
   * 关闭服务器
   */
  async close(): Promise<void> {
    await this.server.close();
  }
}
