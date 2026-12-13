export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'TradeBridge Global API',
    version: '1.0.0',
    description:
      'End-to-end global B2B import-export API covering Authentication, Company Verification, Marketplace, RFQs & Quotations, Real-Time Messaging, Orders, PDF Trade Documentation, Logistics, Shipment Tracking, Customs Clearance, Financial Ledger, Directory, Outreach CRM, and AI Trade Assistant.',
  },
  servers: [{ url: '/api', description: 'Primary API Base' }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'System health check', responses: { '200': { description: 'OK' } } },
    },
    '/auth/register': {
      post: { summary: 'Register user and optional company profile', responses: { '201': { description: 'Registered' } } },
    },
    '/auth/login': {
      post: { summary: 'Authenticate and obtain JWT access & refresh tokens', responses: { '200': { description: 'Authenticated' } } },
    },
    '/companies': {
      get: { summary: 'List public company profiles', responses: { '200': { description: 'Companies list' } } },
      post: { summary: 'Create company profile', security: [{ BearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/marketplace/products': {
      get: { summary: 'Search and filter marketplace products', responses: { '200': { description: 'Paginated products' } } },
      post: { summary: 'Publish a product listing', security: [{ BearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/marketplace/rfqs': {
      get: { summary: 'Browse buying requirements (RFQs)', responses: { '200': { description: 'RFQ list' } } },
      post: { summary: 'Publish an RFQ', security: [{ BearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/operations/orders': {
      get: { summary: 'List company-isolated trade orders', security: [{ BearerAuth: [] }], responses: { '200': { description: 'Orders' } } },
      post: { summary: 'Create a trade order', security: [{ BearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/operations/documents/{id}/pdf': {
      get: { summary: 'Download or stream generated PDF trade document', security: [{ BearerAuth: [] }], responses: { '200': { description: 'PDF binary' } } },
    },
    '/operations/shipments': {
      get: { summary: 'List company shipments', security: [{ BearerAuth: [] }], responses: { '200': { description: 'Shipments' } } },
    },
    '/ecosystem/ai/assist': {
      post: { summary: 'Query AI Trade Assistant via Gemini API', security: [{ BearerAuth: [] }], responses: { '200': { description: 'AI response' } } },
    },
  },
};
