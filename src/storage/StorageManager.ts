/**
 * LogicMap MCP Server - Storage Manager
 * 
 * 负责图谱数据的持久化存储，包括：
 * - 图谱数据的加载和保存
 * - 视图定义的加载和保存
 * - 项目管理（创建、检查存在、列出项目）
 * - 文件锁防止并发访问冲突
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import * as lockfile from 'proper-lockfile';
import {
  LogicMap,
  View,
  ProjectMetadata,
  ProjectListItem,
  LogicMapError,
  ErrorCode
} from '../types/index.js';

/**
 * Storage Manager 类
 * 
 * 管理知识图谱数据的持久化存储
 */
export class StorageManager {
  /** 数据根目录 */
  private readonly dataRoot: string;
  
  /** 当前数据格式版本 */
  private readonly DATA_VERSION = '1.0.0';
  
  /**
   * 构造函数
   * 
   * @param dataRoot 数据根目录（默认为 ~/.logicmap/projects/）
   */
  constructor(dataRoot?: string) {
    this.dataRoot = dataRoot || path.join(os.homedir(), '.logicmap', 'projects');
  }
  
  /**
   * 初始化存储管理器
   * 
   * 创建必要的目录结构
   */
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.dataRoot, { recursive: true, mode: 0o700 });
    } catch (error) {
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to initialize storage directory',
        { error: (error as Error).message },
        'Check file system permissions and disk space'
      );
    }
  }
  
  /**
   * 获取项目目录路径
   * 
   * @param projectId 项目 ID
   * @returns 项目目录路径
   */
  private getProjectPath(projectId: string): string {
    // 验证项目 ID，防止路径遍历攻击
    this.validateProjectId(projectId);
    return path.join(this.dataRoot, projectId);
  }
  
  /**
   * 获取项目信息文件路径
   * 
   * @param projectId 项目 ID
   * @returns 项目信息文件路径
   */
  private getProjectInfoPath(projectId: string): string {
    return path.join(this.getProjectPath(projectId), 'info.json');
  }
  
  /**
   * 获取图谱文件路径
   * 
   * @param projectId 项目 ID
   * @returns 图谱文件路径
   */
  private getGraphPath(projectId: string): string {
    return path.join(this.getProjectPath(projectId), 'graph.json');
  }
  
  /**
   * 获取视图文件路径
   * 
   * @param projectId 项目 ID
   * @returns 视图文件路径
   */
  private getViewsPath(projectId: string): string {
    return path.join(this.getProjectPath(projectId), 'views.json');
  }
  
  /**
   * 验证项目 ID
   * 
   * 防止路径遍历攻击
   * 
   * @param projectId 项目 ID
   */
  private validateProjectId(projectId: string): void {
    // 检查是否包含路径遍历模式
    if (projectId.includes('..') || projectId.includes('/') || projectId.includes('\\')) {
      throw new LogicMapError(
        ErrorCode.PATH_TRAVERSAL_DETECTED,
        'Invalid project ID: path traversal detected',
        { projectId },
        'Use a simple project ID without path separators'
      );
    }
    
    // 检查长度限制
    if (projectId.length === 0 || projectId.length > 200) {
      throw new LogicMapError(
        ErrorCode.INVALID_PARAMETER,
        'Invalid project ID: length must be between 1 and 200 characters',
        { projectId, length: projectId.length },
        'Use a shorter project ID'
      );
    }
    
    // 检查格式（kebab-case）
    if (!/^[a-z0-9-]+$/.test(projectId)) {
      throw new LogicMapError(
        ErrorCode.INVALID_PARAMETER,
        'Invalid project ID: must be kebab-case (lowercase letters, numbers, and hyphens)',
        { projectId },
        'Use kebab-case format (e.g., "my-project")'
      );
    }
  }
  
  /**
   * 检查项目是否存在
   * 
   * @param projectId 项目 ID
   * @returns 是否存在
   */
  async projectExists(projectId: string): Promise<boolean> {
    this.validateProjectId(projectId);
    
    try {
      const projectPath = this.getProjectPath(projectId);
      const stats = await fs.stat(projectPath);
      return stats.isDirectory();
    } catch (error) {
      // 如果文件不存在，返回 false
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return false;
      }
      throw error;
    }
  }
  
  /**
   * 创建新项目
   * 
   * @param projectId 项目 ID
   * @param metadata 项目元数据
   */
  async createProject(projectId: string, metadata: ProjectMetadata): Promise<void> {
    this.validateProjectId(projectId);
    
    // 检查项目是否已存在
    if (await this.projectExists(projectId)) {
      throw new LogicMapError(
        ErrorCode.PROJECT_ALREADY_EXISTS,
        'Project already exists',
        { projectId },
        'Use a different project ID or load the existing project'
      );
    }
    
    try {
      // 创建项目目录
      const projectPath = this.getProjectPath(projectId);
      await fs.mkdir(projectPath, { recursive: true, mode: 0o700 });
      
      // 创建项目信息
      const now = new Date().toISOString();
      const projectInfo = {
        id: projectId,
        name: metadata.name,
        description: metadata.description,
        workspacePath: metadata.workspacePath,
        createdAt: now,
        updatedAt: now
      };
      
      // 保存项目信息
      const infoPath = this.getProjectInfoPath(projectId);
      await fs.writeFile(infoPath, JSON.stringify(projectInfo, null, 2), { encoding: 'utf-8', mode: 0o600 });
      
      // 创建初始图谱
      const initialGraph: LogicMap = {
        version: this.DATA_VERSION,
        project: projectInfo,
        nodes: {},
        edges: []
      };
      
      // 保存初始图谱
      const graphPath = this.getGraphPath(projectId);
      const graphContent = JSON.stringify(initialGraph, null, 2);
      await fs.writeFile(graphPath, graphContent, { encoding: 'utf-8', mode: 0o600 });
      
      // 创建空视图列表
      const viewsPath = this.getViewsPath(projectId);
      await fs.writeFile(viewsPath, JSON.stringify([], null, 2), { encoding: 'utf-8', mode: 0o600 });
      
    } catch (error) {
      // 如果创建失败，尝试清理
      try {
        const projectPath = this.getProjectPath(projectId);
        await fs.rm(projectPath, { recursive: true, force: true });
      } catch {
        // 忽略清理错误
      }
      
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to create project',
        { projectId, error: (error as Error).message },
        'Check file system permissions and disk space'
      );
    }
  }
  
  /**
   * 更新项目信息
   * 
   * @param projectId 项目 ID
   * @param updates 更新的字段
   */
  async updateProjectInfo(projectId: string, updates: Partial<Pick<ProjectMetadata, 'name' | 'description' | 'workspacePath'>>): Promise<void> {
    this.validateProjectId(projectId);
    
    // 检查项目是否存在
    if (!(await this.projectExists(projectId))) {
      throw new LogicMapError(
        ErrorCode.PROJECT_NOT_FOUND,
        'Project not found',
        { projectId },
        'Create the project first or check the project ID'
      );
    }
    
    try {
      // 读取当前项目信息
      const infoPath = this.getProjectInfoPath(projectId);
      const content = await fs.readFile(infoPath, 'utf-8');
      const projectInfo = JSON.parse(content);
      
      // 更新字段
      if (updates.name !== undefined) {
        projectInfo.name = updates.name;
      }
      if (updates.description !== undefined) {
        projectInfo.description = updates.description;
      }
      if (updates.workspacePath !== undefined) {
        projectInfo.workspacePath = updates.workspacePath;
      }
      
      // 更新时间戳
      projectInfo.updatedAt = new Date().toISOString();
      
      // 保存更新后的信息
      await fs.writeFile(infoPath, JSON.stringify(projectInfo, null, 2), { encoding: 'utf-8', mode: 0o600 });
      
      // 同步更新图谱中的项目信息
      const graph = await this.loadGraph(projectId);
      graph.project = projectInfo;
      await this.saveGraph(projectId, graph);
      
    } catch (error) {
      if (error instanceof LogicMapError) {
        throw error;
      }
      
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to update project info',
        { projectId, error: (error as Error).message },
        'Check file system permissions'
      );
    }
  }
  
  /**
   * 删除项目
   * 
   * @param projectId 项目 ID
   */
  async deleteProject(projectId: string): Promise<void> {
    this.validateProjectId(projectId);
    
    // 检查项目是否存在
    if (!(await this.projectExists(projectId))) {
      throw new LogicMapError(
        ErrorCode.PROJECT_NOT_FOUND,
        'Project not found',
        { projectId },
        'Check the project ID'
      );
    }
    
    try {
      // 删除整个项目目录
      const projectPath = this.getProjectPath(projectId);
      await fs.rm(projectPath, { recursive: true, force: true });
      
    } catch (error) {
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to delete project',
        { projectId, error: (error as Error).message },
        'Check file system permissions'
      );
    }
  }
  
  /**
   * 列出所有项目
   * 
   * @returns 项目列表
   */
  async listProjects(): Promise<ProjectListItem[]> {
    try {
      // 确保数据目录存在
      await this.initialize();
      
      // 读取所有项目目录
      const entries = await fs.readdir(this.dataRoot, { withFileTypes: true });
      
      const projects: ProjectListItem[] = [];
      
      for (const entry of entries) {
        if (entry.isDirectory()) {
          try {
            // 尝试读取项目信息文件
            const infoPath = this.getProjectInfoPath(entry.name);
            const content = await fs.readFile(infoPath, 'utf-8');
            const projectInfo = JSON.parse(content);
            
            projects.push({
              id: projectInfo.id,
              name: projectInfo.name,
              description: projectInfo.description,
              workspacePath: projectInfo.workspacePath,
              createdAt: projectInfo.createdAt,
              updatedAt: projectInfo.updatedAt
            });
          } catch {
            // 如果没有 info.json，尝试从 graph.json 读取（向后兼容）
            try {
              const graph = await this.loadGraph(entry.name);
              
              projects.push({
                id: entry.name,
                name: graph.project.name,
                description: graph.project.description,
                workspacePath: graph.project.workspacePath || '',
                createdAt: graph.project.createdAt,
                updatedAt: graph.project.updatedAt
              });
            } catch {
              // 忽略无效的项目目录
              continue;
            }
          }
        }
      }
      
      return projects;
      
    } catch (error) {
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to list projects',
        { error: (error as Error).message },
        'Check file system permissions'
      );
    }
  }
  
  /**
   * 加载项目图谱
   * 
   * @param projectId 项目 ID
   * @returns 图谱数据
   */
  async loadGraph(projectId: string): Promise<LogicMap> {
    this.validateProjectId(projectId);
    
    // 检查项目是否存在
    if (!(await this.projectExists(projectId))) {
      throw new LogicMapError(
        ErrorCode.PROJECT_NOT_FOUND,
        'Project not found',
        { projectId },
        'Create the project first or check the project ID'
      );
    }
    
    const graphPath = this.getGraphPath(projectId);
    
    try {
      // 使用文件锁读取
      const release = await lockfile.lock(graphPath, {
        retries: {
          retries: 5,
          minTimeout: 100,
          maxTimeout: 1000
        }
      });
      
      try {
        // 读取文件内容
        const content = await fs.readFile(graphPath, 'utf-8');
        
        // 解析 JSON
        let graph: LogicMap;
        try {
          graph = JSON.parse(content);
        } catch (parseError) {
          throw new LogicMapError(
            ErrorCode.INVALID_DATA_FORMAT,
            'Invalid JSON format in graph file',
            { projectId, error: (parseError as Error).message },
            'Check the graph.json file for syntax errors or restore from backup'
          );
        }
        
        // 验证图谱数据
        this.validateGraph(graph);
        
        return graph;
        
      } finally {
        // 释放文件锁
        await release();
      }
      
    } catch (error) {
      // 如果是 LogicMapError，直接抛出
      if (error instanceof LogicMapError) {
        throw error;
      }
      
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to load graph',
        { projectId, error: (error as Error).message },
        'Check file system permissions and file integrity'
      );
    }
  }
  
  /**
   * 保存项目图谱
   * 
   * @param projectId 项目 ID
   * @param graph 图谱数据
   */
  async saveGraph(projectId: string, graph: LogicMap): Promise<void> {
    this.validateProjectId(projectId);
    
    // 验证图谱数据
    this.validateGraph(graph);
    
    // 更新时间戳
    graph.project.updatedAt = new Date().toISOString();
    
    const graphPath = this.getGraphPath(projectId);
    
    try {
      // 确保项目目录存在
      const projectPath = this.getProjectPath(projectId);
      await fs.mkdir(projectPath, { recursive: true, mode: 0o700 });
      
      // 序列化为 JSON
      const content = JSON.stringify(graph, null, 2);
      
      // 创建备份（如果文件存在）
      try {
        await fs.access(graphPath);
        const backupPath = `${graphPath}.backup`;
        await fs.copyFile(graphPath, backupPath);
      } catch {
        // 文件不存在，无需备份
      }
      
      // 写入文件（先写入临时文件，然后重命名）
      const tempPath = `${graphPath}.tmp`;
      await fs.writeFile(tempPath, content, { encoding: 'utf-8', mode: 0o600 });
      await fs.rename(tempPath, graphPath);
      
    } catch (error) {
      // 如果是 LogicMapError，直接抛出
      if (error instanceof LogicMapError) {
        throw error;
      }
      
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to save graph',
        { projectId, error: (error as Error).message },
        'Check file system permissions and disk space'
      );
    }
  }
  
  /**
   * 加载视图定义
   * 
   * @param projectId 项目 ID
   * @returns 视图列表
   */
  async loadViews(projectId: string): Promise<View[]> {
    this.validateProjectId(projectId);
    
    // 检查项目是否存在
    if (!(await this.projectExists(projectId))) {
      throw new LogicMapError(
        ErrorCode.PROJECT_NOT_FOUND,
        'Project not found',
        { projectId },
        'Create the project first or check the project ID'
      );
    }
    
    const viewsPath = this.getViewsPath(projectId);
    
    try {
      // 检查文件是否存在
      try {
        await fs.access(viewsPath);
      } catch {
        // 文件不存在，返回空数组
        return [];
      }
      
      // 使用文件锁读取
      const release = await lockfile.lock(viewsPath, {
        retries: {
          retries: 5,
          minTimeout: 100,
          maxTimeout: 1000
        }
      });
      
      try {
        // 读取文件内容
        const content = await fs.readFile(viewsPath, 'utf-8');
        
        // 解析 JSON
        let views: View[];
        try {
          views = JSON.parse(content);
        } catch (parseError) {
          throw new LogicMapError(
            ErrorCode.INVALID_DATA_FORMAT,
            'Invalid JSON format in views file',
            { projectId, error: (parseError as Error).message },
            'Check the views.json file for syntax errors or restore from backup'
          );
        }
        
        // 验证视图数据
        if (!Array.isArray(views)) {
          throw new LogicMapError(
            ErrorCode.INVALID_DATA_FORMAT,
            'Views data must be an array',
            { projectId },
            'Check the views.json file format'
          );
        }
        
        return views;
        
      } finally {
        // 释放文件锁
        await release();
      }
      
    } catch (error) {
      // 如果是 LogicMapError，直接抛出
      if (error instanceof LogicMapError) {
        throw error;
      }
      
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to load views',
        { projectId, error: (error as Error).message },
        'Check file system permissions and file integrity'
      );
    }
  }
  
  /**
   * 保存视图定义
   * 
   * @param projectId 项目 ID
   * @param views 视图列表
   */
  async saveViews(projectId: string, views: View[]): Promise<void> {
    this.validateProjectId(projectId);
    
    // 验证视图数据
    if (!Array.isArray(views)) {
      throw new LogicMapError(
        ErrorCode.INVALID_PARAMETER,
        'Views must be an array',
        { projectId },
        'Provide a valid array of views'
      );
    }
    
    const viewsPath = this.getViewsPath(projectId);
    
    try {
      // 确保项目目录存在
      const projectPath = this.getProjectPath(projectId);
      await fs.mkdir(projectPath, { recursive: true, mode: 0o700 });
      
      // 序列化为 JSON
      const content = JSON.stringify(views, null, 2);
      
      // 创建备份（如果文件存在）
      try {
        await fs.access(viewsPath);
        const backupPath = `${viewsPath}.backup`;
        await fs.copyFile(viewsPath, backupPath);
      } catch {
        // 文件不存在，无需备份
      }
      
      // 写入文件（先写入临时文件，然后重命名）
      const tempPath = `${viewsPath}.tmp`;
      await fs.writeFile(tempPath, content, { encoding: 'utf-8', mode: 0o600 });
      await fs.rename(tempPath, viewsPath);
      
    } catch (error) {
      // 如果是 LogicMapError，直接抛出
      if (error instanceof LogicMapError) {
        throw error;
      }
      
      throw new LogicMapError(
        ErrorCode.STORAGE_ERROR,
        'Failed to save views',
        { projectId, error: (error as Error).message },
        'Check file system permissions and disk space'
      );
    }
  }
  
  /**
   * 验证图谱数据
   * 
   * @param graph 图谱数据
   */
  private validateGraph(graph: LogicMap): void {
    // 验证基本结构
    if (!graph || typeof graph !== 'object') {
      throw new LogicMapError(
        ErrorCode.INVALID_DATA_FORMAT,
        'Graph must be an object',
        {},
        'Check the graph data structure'
      );
    }
    
    // 验证版本
    if (!graph.version || typeof graph.version !== 'string') {
      throw new LogicMapError(
        ErrorCode.INVALID_DATA_FORMAT,
        'Graph version is required',
        {},
        'Ensure the graph has a valid version field'
      );
    }
    
    // 验证项目信息
    if (!graph.project || typeof graph.project !== 'object') {
      throw new LogicMapError(
        ErrorCode.INVALID_DATA_FORMAT,
        'Graph project info is required',
        {},
        'Ensure the graph has a valid project field'
      );
    }
    
    // 验证节点字典
    if (!graph.nodes || typeof graph.nodes !== 'object') {
      throw new LogicMapError(
        ErrorCode.INVALID_DATA_FORMAT,
        'Graph nodes must be an object',
        {},
        'Ensure the graph has a valid nodes field'
      );
    }
    
    // 验证边数组
    if (!Array.isArray(graph.edges)) {
      throw new LogicMapError(
        ErrorCode.INVALID_DATA_FORMAT,
        'Graph edges must be an array',
        {},
        'Ensure the graph has a valid edges field'
      );
    }
    
    // 验证节点引用完整性
    for (const edge of graph.edges) {
      if (!graph.nodes[edge.from]) {
        throw new LogicMapError(
          ErrorCode.INVALID_DATA_FORMAT,
          'Edge references non-existent source node',
          { from: edge.from, to: edge.to },
          'Ensure all edges reference valid nodes'
        );
      }
      
      if (!graph.nodes[edge.to]) {
        throw new LogicMapError(
          ErrorCode.INVALID_DATA_FORMAT,
          'Edge references non-existent target node',
          { from: edge.from, to: edge.to },
          'Ensure all edges reference valid nodes'
        );
      }
    }
  }
}

