// ManPatel8032/AssetFlow @ ea06521 — apiRoutes.ts, middleware/{auth,roleGuard}.ts,
// transferController.ts, reportController.ts and migration 0003_allocations_transfers.sql.
export default {
  nodes: {
    web: {
      layer: 0, icon: 'next', title: 'Next.js', subtitle: 'Asset dashboard',
      description: 'The transfers and reports pages use a shared fetch helper. It reads the sign-in token from a cookie and sends it as a bearer token.',
    },
    api: {
      layer: 1, icon: 'server', title: 'Express.js', subtitle: 'JWT & roles',
      description: 'Express verifies the JWT and loads the current role from PostgreSQL. Only asset managers and department heads can approve transfers.',
    },
    transfers: {
      layer: 2, icon: 'transfer', title: 'Transfers', subtitle: 'Approvals',
      description: 'When a manager approves a pending request, the controller closes the current allocation and creates one for the new holder.',
    },
    reports: {
      layer: 2, icon: 'report', title: 'Reports', subtitle: 'CSV exports',
      description: 'The report routes query utilization, maintenance history and audit results. Export endpoints return CSV attachments directly to the browser.',
    },
    database: {
      layer: 3, icon: 'database', title: 'PostgreSQL', subtitle: 'Asset records',
      description: 'The pg connection pool runs SQL against assets, profiles and allocation history. Each transfer references the asset and both employee profiles.',
    },
  },
  connections: [
    ['web', 'api', 'Authenticated requests'],
    ['api', 'transfers', 'Transfer requests and approvals'],
    ['api', 'reports', 'Report requests'],
    ['transfers', 'database', 'Allocation changes'],
    ['reports', 'database', 'Report queries'],
  ],
  decision: 'Approval locks the pending transfer and updates both allocations in one transaction. A second approval cannot transfer the same asset twice.',
};
