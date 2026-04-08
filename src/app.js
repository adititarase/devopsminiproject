const express = require('express');
const path = require('path');
const { checkConnection, getDb } = require('./db');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // In-memory database
  const db = {
    projects: [],
    tasks: [],
    activity: [],
    nextProjectId: 1,
    nextTaskId: 1,
    nextActivityId: 1
  };

  const logActivity = (kind, message, projectId = null, taskId = null) => {
    db.activity.unshift({
      id: db.nextActivityId++,
      kind,
      message,
      projectId,
      taskId,
      createdAt: new Date().toISOString()
    });
    db.activity = db.activity.slice(0, 150);
  };

  const stripMongoId = (item) => {
    if (!item) return item;
    const { _id, ...rest } = item;
    return rest;
  };

  const getMongoDbOrNull = async () => {
    try {
      return await getDb();
    } catch (error) {
      return null;
    }
  };

  const nextSequence = async (mongoDb, counterName) => {
    const result = await mongoDb.collection('counters').findOneAndUpdate(
      { _id: counterName },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after', includeResultMetadata: true }
    );

    return result.value.seq;
  };

  const logActivityRecord = async (kind, message, projectId = null, taskId = null, mongoDb = null) => {
    const now = new Date().toISOString();

    if (mongoDb) {
      const id = await nextSequence(mongoDb, 'activityId');
      await mongoDb.collection('activity').insertOne({
        id,
        kind,
        message,
        projectId,
        taskId,
        createdAt: now
      });
      return;
    }

    logActivity(kind, message, projectId, taskId);
  };

  // Middleware for error responses
  const sendError = (res, status, message) => {
    res.status(status).json({ error: message });
  };

  // Health check
  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', service: 'project-management-api' });
  });

  // Database connection status
  app.get('/api/database/status', async (req, res) => {
    const status = await checkConnection();
    res.status(200).json(status);
  });

  // API Info
  app.get('/api', (req, res) => {
    res.json({
      name: 'Project Management API',
      version: '1.0.0',
      endpoints: {
        projects: '/api/projects',
        tasks: '/api/tasks'
      }
    });
  });

  // ===== PROJECTS =====

  app.get('/api/projects', async (req, res) => {
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const [projects, tasks] = await Promise.all([
        mongoDb.collection('projects').find({}, { projection: { _id: 0 } }).toArray(),
        mongoDb.collection('tasks').find({}, { projection: { _id: 0, projectId: 1, status: 1 } }).toArray()
      ]);

      const withCounts = projects.map((project) => {
        const projectTasks = tasks.filter((task) => task.projectId === project.id);
        return {
          ...project,
          taskCount: projectTasks.length,
          completedCount: projectTasks.filter((task) => task.status === 'completed').length
        };
      });

      return res.json(withCounts);
    }

    const projectsWithTaskCounts = db.projects.map((project) => ({
      ...project,
      taskCount: db.tasks.filter((t) => t.projectId === project.id).length,
      completedCount: db.tasks.filter((t) => t.projectId === project.id && t.status === 'completed').length
    }));

    return res.json(projectsWithTaskCounts);
  });

  app.post('/api/projects', async (req, res) => {
    const { name, description } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return sendError(res, 400, 'Project name is required');
    }

    if (description && typeof description !== 'string') {
      return sendError(res, 400, 'Description must be a string');
    }

    const project = {
      name: name.trim(),
      description: description ? description.trim() : '',
      createdAt: new Date().toISOString(),
      color: '#' + Math.floor(Math.random() * 16777215).toString(16)
    };

    const mongoDb = await getMongoDbOrNull();
    if (mongoDb) {
      project.id = await nextSequence(mongoDb, 'projectId');
      await mongoDb.collection('projects').insertOne(project);
      await logActivityRecord('project_created', `Project created: ${project.name}`, project.id, null, mongoDb);
      return res.status(201).json(project);
    }

    project.id = db.nextProjectId++;
    db.projects.push(project);
    logActivity('project_created', `Project created: ${project.name}`, project.id, null);
    return res.status(201).json(project);
  });

  app.get('/api/projects/:projectId', async (req, res) => {
    const projectId = Number(req.params.projectId);
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const [project, tasks] = await Promise.all([
        mongoDb.collection('projects').findOne({ id: projectId }, { projection: { _id: 0 } }),
        mongoDb.collection('tasks').find({ projectId }, { projection: { _id: 0 } }).toArray()
      ]);

      if (!project) return sendError(res, 404, 'Project not found');
      return res.json({ ...project, tasks });
    }

    const project = db.projects.find((p) => p.id === projectId);
    if (!project) return sendError(res, 404, 'Project not found');

    const tasks = db.tasks.filter((t) => t.projectId === project.id);
    return res.json({ ...project, tasks });
  });

  app.patch('/api/projects/:projectId', async (req, res) => {
    const projectId = Number(req.params.projectId);
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const current = await mongoDb.collection('projects').findOne({ id: projectId });
      if (!current) return sendError(res, 404, 'Project not found');

      const update = {};
      if (req.body.name && typeof req.body.name === 'string') {
        update.name = req.body.name.trim();
      }
      if (req.body.description && typeof req.body.description === 'string') {
        update.description = req.body.description.trim();
      }

      if (Object.keys(update).length) {
        await mongoDb.collection('projects').updateOne({ id: projectId }, { $set: update });
      }

      const updated = await mongoDb.collection('projects').findOne({ id: projectId }, { projection: { _id: 0 } });
      await logActivityRecord('project_updated', `Project updated: ${updated.name}`, updated.id, null, mongoDb);
      return res.json(updated);
    }

    const project = db.projects.find((p) => p.id === projectId);
    if (!project) return sendError(res, 404, 'Project not found');

    if (req.body.name && typeof req.body.name === 'string') {
      project.name = req.body.name.trim();
    }

    if (req.body.description && typeof req.body.description === 'string') {
      project.description = req.body.description.trim();
    }

    logActivity('project_updated', `Project updated: ${project.name}`, project.id, null);
    return res.json(project);
  });

  app.delete('/api/projects/:projectId', async (req, res) => {
    const projectId = Number(req.params.projectId);
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const project = await mongoDb.collection('projects').findOne({ id: projectId }, { projection: { _id: 0 } });
      if (!project) return sendError(res, 404, 'Project not found');

      await Promise.all([
        mongoDb.collection('projects').deleteOne({ id: projectId }),
        mongoDb.collection('tasks').deleteMany({ projectId })
      ]);

      await logActivityRecord('project_deleted', `Project deleted: ${project.name}`, projectId, null, mongoDb);
      return res.json({ message: 'Project deleted' });
    }

    const index = db.projects.findIndex((p) => p.id === projectId);
    if (index === -1) return sendError(res, 404, 'Project not found');

    const projectName = db.projects[index].name;
    db.projects.splice(index, 1);
    db.tasks = db.tasks.filter((t) => t.projectId !== projectId);

    logActivity('project_deleted', `Project deleted: ${projectName}`, projectId, null);
    return res.json({ message: 'Project deleted' });
  });

  // ===== TASKS =====

  app.get('/api/tasks', async (req, res) => {
    const { projectId, status, priority } = req.query;
    const mongoDb = await getMongoDbOrNull();
    let filtered = [];

    if (mongoDb) {
      const query = {};
      if (projectId) query.projectId = Number(projectId);
      if (status) query.status = status;
      if (priority) query.priority = priority;

      filtered = await mongoDb.collection('tasks').find(query, { projection: { _id: 0 } }).toArray();
    } else {
      filtered = db.tasks;

      if (projectId) {
        filtered = filtered.filter((t) => t.projectId === Number(projectId));
      }

      if (status) {
        filtered = filtered.filter((t) => t.status === status);
      }

      if (priority) {
        filtered = filtered.filter((t) => t.priority === priority);
      }
    }

    filtered.sort((a, b) => {
      const priorityOrder = { high: 1, medium: 2, low: 3 };
      return (priorityOrder[a.priority] || 3) - (priorityOrder[b.priority] || 3);
    });

    return res.json(filtered);
  });

  app.post('/api/tasks', async (req, res) => {
    const { projectId, title, description, priority, dueDate, assignee } = req.body;

    const mongoDb = await getMongoDbOrNull();
    const numericProjectId = Number(projectId);

    if (mongoDb) {
      const project = await mongoDb.collection('projects').findOne({ id: numericProjectId }, { projection: { _id: 0 } });
      if (!projectId || !project) {
        return sendError(res, 400, 'Valid projectId is required');
      }
    } else if (!projectId || !db.projects.find((p) => p.id === numericProjectId)) {
      return sendError(res, 400, 'Valid projectId is required');
    }

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return sendError(res, 400, 'Task title is required');
    }

    if (priority && !['low', 'medium', 'high'].includes(priority)) {
      return sendError(res, 400, 'Priority must be low, medium, or high');
    }

    const task = {
      projectId: numericProjectId,
      title: title.trim(),
      description: description ? description.trim() : '',
      priority: priority || 'medium',
      status: 'todo',
      dueDate: dueDate || null,
      assignee: assignee || null,
      createdAt: new Date().toISOString()
    };

    if (mongoDb) {
      task.id = await nextSequence(mongoDb, 'taskId');
      await mongoDb.collection('tasks').insertOne(task);
      await logActivityRecord('task_created', `Task created: ${task.title}`, task.projectId, task.id, mongoDb);
      return res.status(201).json(task);
    }

    task.id = db.nextTaskId++;
    db.tasks.push(task);
    logActivity('task_created', `Task created: ${task.title}`, task.projectId, task.id);
    return res.status(201).json(task);
  });

  app.get('/api/tasks/:taskId', async (req, res) => {
    const taskId = Number(req.params.taskId);
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const task = await mongoDb.collection('tasks').findOne({ id: taskId }, { projection: { _id: 0 } });
      if (!task) return sendError(res, 404, 'Task not found');
      return res.json(task);
    }

    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) return sendError(res, 404, 'Task not found');
    return res.json(task);
  });

  app.patch('/api/tasks/:taskId', async (req, res) => {
    const taskId = Number(req.params.taskId);
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const current = await mongoDb.collection('tasks').findOne({ id: taskId }, { projection: { _id: 0 } });
      if (!current) return sendError(res, 404, 'Task not found');

      const { title, description, priority, status, dueDate, assignee } = req.body;
      const update = {};

      if (title && typeof title === 'string') update.title = title.trim();
      if (description && typeof description === 'string') update.description = description.trim();
      if (priority && ['low', 'medium', 'high'].includes(priority)) update.priority = priority;
      if (status && ['todo', 'in-progress', 'completed'].includes(status)) update.status = status;
      if (dueDate) update.dueDate = dueDate;
      if (assignee) update.assignee = assignee;

      if (Object.keys(update).length) {
        await mongoDb.collection('tasks').updateOne({ id: taskId }, { $set: update });
      }

      const updated = await mongoDb.collection('tasks').findOne({ id: taskId }, { projection: { _id: 0 } });
      await logActivityRecord('task_updated', `Task updated: ${updated.title}`, updated.projectId, updated.id, mongoDb);
      return res.json(updated);
    }

    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) return sendError(res, 404, 'Task not found');

    const { title, description, priority, status, dueDate, assignee } = req.body;

    if (title && typeof title === 'string') task.title = title.trim();
    if (description && typeof description === 'string') task.description = description.trim();
    if (priority && ['low', 'medium', 'high'].includes(priority)) task.priority = priority;
    if (status && ['todo', 'in-progress', 'completed'].includes(status)) task.status = status;
    if (dueDate) task.dueDate = dueDate;
    if (assignee) task.assignee = assignee;

    logActivity('task_updated', `Task updated: ${task.title}`, task.projectId, task.id);
    return res.json(task);
  });

  app.delete('/api/tasks/:taskId', async (req, res) => {
    const taskId = Number(req.params.taskId);
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const task = await mongoDb.collection('tasks').findOne({ id: taskId }, { projection: { _id: 0 } });
      if (!task) return sendError(res, 404, 'Task not found');

      await mongoDb.collection('tasks').deleteOne({ id: taskId });
      await logActivityRecord('task_deleted', `Task deleted: ${task.title}`, task.projectId, task.id, mongoDb);
      return res.json({ message: 'Task deleted' });
    }

    const index = db.tasks.findIndex((t) => t.id === taskId);
    if (index === -1) return sendError(res, 404, 'Task not found');

    const deletedTask = db.tasks[index];
    db.tasks.splice(index, 1);
    logActivity('task_deleted', `Task deleted: ${deletedTask.title}`, deletedTask.projectId, deletedTask.id);
    return res.json({ message: 'Task deleted' });
  });

  // Statistics
  app.get('/api/stats', async (req, res) => {
    const now = new Date().toISOString().slice(0, 10);
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const [projects, tasks] = await Promise.all([
        mongoDb.collection('projects').countDocuments(),
        mongoDb.collection('tasks').find({}, { projection: { _id: 0, status: 1, priority: 1, dueDate: 1 } }).toArray()
      ]);

      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t) => t.status === 'completed').length;

      return res.json({
        totalProjects: projects,
        totalTasks,
        completedTasks,
        inProgressTasks: tasks.filter((t) => t.status === 'in-progress').length,
        highPriorityTasks: tasks.filter((t) => t.priority === 'high' && t.status !== 'completed').length,
        overdueTasks: tasks.filter((t) => t.dueDate && t.dueDate < now && t.status !== 'completed').length,
        completionRate: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100)
      });
    }

    const totalTasks = db.tasks.length;
    const completedTasks = db.tasks.filter((t) => t.status === 'completed').length;

    return res.json({
      totalProjects: db.projects.length,
      totalTasks,
      completedTasks,
      inProgressTasks: db.tasks.filter((t) => t.status === 'in-progress').length,
      highPriorityTasks: db.tasks.filter((t) => t.priority === 'high' && t.status !== 'completed').length,
      overdueTasks: db.tasks.filter((t) => t.dueDate && t.dueDate < now && t.status !== 'completed').length,
      completionRate: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100)
    });
  });

  app.get('/api/activity', async (req, res) => {
    const limit = Number(req.query.limit) || 20;
    const projectId = req.query.projectId ? Number(req.query.projectId) : null;

    const mongoDb = await getMongoDbOrNull();
    const safeLimit = Math.max(1, Math.min(limit, 100));

    if (mongoDb) {
      const query = projectId ? { projectId } : {};
      const items = await mongoDb
        .collection('activity')
        .find(query, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(safeLimit)
        .toArray();

      return res.json(items.map(stripMongoId));
    }

    const items = projectId ? db.activity.filter((item) => item.projectId === projectId) : db.activity;
    return res.json(items.slice(0, safeLimit));
  });

  app.get('/api/overview', async (req, res) => {
    const mongoDb = await getMongoDbOrNull();

    if (mongoDb) {
      const [projects, tasks, activity] = await Promise.all([
        mongoDb.collection('projects').find({}, { projection: { _id: 0 } }).toArray(),
        mongoDb.collection('tasks').find({}, { projection: { _id: 0 } }).toArray(),
        mongoDb.collection('activity').find({}, { projection: { _id: 0 } }).sort({ createdAt: -1 }).limit(10).toArray()
      ]);

      const overviewProjects = projects.map((project) => {
        const projectTasks = tasks.filter((task) => task.projectId === project.id);
        const completed = projectTasks.filter((task) => task.status === 'completed').length;
        const progress = projectTasks.length ? Math.round((completed / projectTasks.length) * 100) : 0;
        const upcoming = projectTasks
          .filter((task) => task.dueDate && task.status !== 'completed')
          .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
          .slice(0, 3);

        return {
          ...project,
          progress,
          taskCount: projectTasks.length,
          completedCount: completed,
          upcoming
        };
      });

      return res.json({
        projects: overviewProjects,
        recentActivity: activity.map(stripMongoId)
      });
    }

    const projects = db.projects.map((project) => {
      const tasks = db.tasks.filter((task) => task.projectId === project.id);
      const completed = tasks.filter((task) => task.status === 'completed').length;
      const progress = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
      const upcoming = tasks
        .filter((task) => task.dueDate && task.status !== 'completed')
        .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
        .slice(0, 3);

      return {
        ...project,
        progress,
        taskCount: tasks.length,
        completedCount: completed,
        upcoming
      };
    });

    return res.json({
      projects,
      recentActivity: db.activity.slice(0, 10)
    });
  });

  return app;
}

module.exports = { createApp };
