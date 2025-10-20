import { Hono } from 'hono';
import type { Bindings, ApiResponse } from '../types';
import { DatabaseService } from '../lib/db';

const projects = new Hono<{ Bindings: Bindings }>();

// 프로젝트 목록 조회
projects.get('/', async (c) => {
  const db = new DatabaseService(c.env.DB);
  const projectList = await db.listProjects();
  
  const response: ApiResponse = {
    success: true,
    data: projectList
  };
  
  return c.json(response);
});

// 프로젝트 생성
projects.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const { name, description } = body;
    
    if (!name) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Project name is required'
      }, 400);
    }
    
    const db = new DatabaseService(c.env.DB);
    const projectId = await db.createProject(name, description);
    const project = await db.getProject(projectId);
    
    return c.json<ApiResponse>({
      success: true,
      data: project,
      message: 'Project created successfully'
    }, 201);
  } catch (error) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Failed to create project'
    }, 500);
  }
});

// 프로젝트 상세 조회
projects.get('/:id', async (c) => {
  const id = parseInt(c.req.param('id'));
  const db = new DatabaseService(c.env.DB);
  const project = await db.getProject(id);
  
  if (!project) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Project not found'
    }, 404);
  }
  
  return c.json<ApiResponse>({
    success: true,
    data: project
  });
});

// 프로젝트 상태 업데이트
projects.patch('/:id/status', async (c) => {
  try {
    const id = parseInt(c.req.param('id'));
    const body = await c.req.json();
    const { status } = body;
    
    if (!status || !['draft', 'in_review', 'completed'].includes(status)) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Invalid status'
      }, 400);
    }
    
    const db = new DatabaseService(c.env.DB);
    await db.updateProjectStatus(id, status);
    const project = await db.getProject(id);
    
    return c.json<ApiResponse>({
      success: true,
      data: project,
      message: 'Project status updated'
    });
  } catch (error) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Failed to update project status'
    }, 500);
  }
});

export default projects;
