// jp4812/Collaborative-Workspace @ 645c1f0 — public/js/dashboard.js, middleware/auth.js,
// routes/{workspaceRoutes,taskRoutes}.js, models/{Task,Workspace}.js and services/cache.service.js.
export default {
  nodes: {
    web: {
      layer: 0, icon: 'browser', title: 'JavaScript', subtitle: 'Kanban board',
      description: 'The browser loads workspaces and tasks with fetch. Moving a card sends a PATCH request to /api/tasks/:id/status with a bearer token.',
    },
    api: {
      layer: 1, icon: 'server', title: 'Express.js', subtitle: 'JWT access',
      description: 'After verifying the token, middleware looks up the active user in the organization. Route guards use the account’s current role to authorize actions.',
    },
    board: {
      layer: 2, icon: 'board', title: 'Task routes', subtitle: 'Workspace API',
      description: 'The task list route checks workspace access before reading cached results. Changing a task’s status saves the task and invalidates affected cache entries.',
    },
    database: {
      layer: 3, icon: 'mongo', title: 'MongoDB', subtitle: 'Mongoose',
      description: 'Workspaces reference their organization and members. Tasks reference a workspace and assignee, with an index on workspace, assignee and status.',
    },
    cache: {
      layer: 3, icon: 'cache', title: 'Redis', subtitle: 'Optional cache',
      description: 'Redis keeps selected responses for up to five minutes. Cache keys include the organization, user and query filters to separate different views.',
    },
  },
  connections: [
    ['web', 'api', 'Board requests'],
    ['api', 'board', 'Authenticated user and organization'],
    ['board', 'database', 'Membership checks and task updates'],
    ['board', 'cache', 'Read, populate and invalidate cached lists'],
  ],
  decision: 'MongoDB remains the source of truth. If Redis is unavailable or a cache read times out, the API can still return the task list from MongoDB.',
};
