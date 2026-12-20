// ManPatel8032/PeoplePay360 @ dbb6f83 — Dockerfile, backend/src/{index,auth}.js,
// routes/payroll.js, lib/{payroll,pdf,mail}.js and schema.sql.
export default {
  nodes: {
    web: {
      layer: 0, icon: 'react', title: 'React', subtitle: 'Payroll console',
      description: 'The pay run wizard sends employee selections to the API. The shared client attaches an access token and can refresh an expired session.',
    },
    api: {
      layer: 1, icon: 'server', title: 'Express.js', subtitle: 'HR & payroll API',
      description: 'Express checks payroll permissions before computing, validating or marking a run as paid. In the Docker build it also serves the Vite frontend.',
    },
    engine: {
      layer: 2, icon: 'calculator', title: 'Pay engine', subtitle: 'Salary rules',
      description: 'For each employee, the engine combines the contract, attendance and leave for the pay period. It evaluates salary rules to produce individual payslip lines.',
    },
    pdf: {
      layer: 2, icon: 'report', title: 'PDFKit', subtitle: 'Payslips',
      description: 'The payslip routes render the breakdown as a PDF. Employees can download a copy, and payroll staff can send PDFs in bulk.',
    },
    database: {
      layer: 3, icon: 'database', title: 'PostgreSQL', subtitle: 'HR records',
      description: 'Foreign keys link payslip lines to payslips and pay runs. A unique constraint allows only one payslip per employee in each run.',
    },
    mail: {
      layer: 3, icon: 'mail', title: 'Nodemailer', subtitle: 'PDF delivery',
      description: 'The mail helper attaches the rendered PDF and sends it through SMTP when configured. Without SMTP it writes the output to a local outbox.',
    },
  },
  connections: [
    ['web', 'api', 'Authenticated API requests'],
    ['api', 'engine', 'Compute pay run'],
    ['api', 'pdf', 'Render payslip'],
    ['engine', 'database', 'Read payroll data and save payslip lines'],
    ['pdf', 'mail', 'PDF attachment'],
  ],
  decision: 'The engine saves employee details with the payslip. Later changes to a name or department leave the historical pay record intact.',
};
