import type {
  HealthStatus,
  Priority,
  ProjectRole,
  ProjectStatus,
  StageCategory,
} from '@/types/api';

export interface ProjectDef {
  key: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  status: ProjectStatus;
  health: HealthStatus;
  priority: Priority;
  /** Days relative to "now" (negative = past). */
  start: number;
  due: number;
  budget: number | null;
  owner: string;
  members: [email: string, role: ProjectRole][];
  stages?: [name: string, category: StageCategory, color: string, wip?: number][];
  labels: [name: string, color: string][];
  tasks: string[];
}

export const DEFAULT_STAGES: [string, StageCategory, string][] = [
  ['To Do', 'TODO', '#64748b'],
  ['In Progress', 'IN_PROGRESS', '#3b82f6'],
  ['Review', 'REVIEW', '#f59e0b'],
  ['Done', 'DONE', '#22c55e'],
];

const e = (local: string) => `${local}@taskflow.test`;

export const PROJECTS: ProjectDef[] = [
  {
    key: 'WEB',
    name: 'Website Redesign',
    description:
      'Rebuild the marketing site on the new design system: faster pages, better SEO and an accessible, mobile-first layout.',
    color: '#6366f1',
    icon: 'globe',
    status: 'ACTIVE',
    health: 'AT_RISK',
    priority: 'HIGH',
    start: -70,
    due: 21,
    budget: 85000,
    owner: e('manager'),
    members: [
      [e('member'), 'CONTRIBUTOR'],
      [e('aisha.okafor'), 'CONTRIBUTOR'],
      [e('liam.obrien'), 'CONTRIBUTOR'],
      [e('diego.alvarez'), 'CONTRIBUTOR'],
      [e('maya.chen'), 'MANAGER'],
      [e('guest'), 'VIEWER'],
    ],
    stages: [
      ['Backlog', 'TODO', '#94a3b8'],
      ['To Do', 'TODO', '#64748b'],
      ['In Progress', 'IN_PROGRESS', '#3b82f6', 4],
      ['Review', 'REVIEW', '#f59e0b', 3],
      ['QA', 'REVIEW', '#a855f7'],
      ['Done', 'DONE', '#22c55e'],
    ],
    labels: [
      ['Design', '#ec4899'],
      ['Frontend', '#3b82f6'],
      ['SEO', '#14b8a6'],
      ['Accessibility', '#8b5cf6'],
      ['Content', '#f97316'],
    ],
    tasks: [
      'Audit current site performance with Lighthouse',
      'Define new information architecture',
      'Design homepage hero variations',
      'Build responsive navigation component',
      'Migrate blog posts to the new CMS',
      'Implement pricing page with plan comparison',
      'Set up redirects for retired URLs',
      'Write alt text for all product images',
      'Fix colour contrast issues on CTA buttons',
      'Add structured data for product pages',
      'Create 404 and error page designs',
      'Integrate newsletter signup with Mailchimp',
      'Optimize hero images (WebP + lazy loading)',
      'Keyboard navigation pass on all menus',
      'Customer logos carousel',
      'Rewrite About page copy',
      'Cookie consent banner',
      'Cross-browser QA on Safari and Firefox',
      'Analytics events for signup funnel',
      'Footer redesign with sitemap links',
      'Case studies template',
      'Launch checklist and go-live plan',
    ],
  },
  {
    key: 'MOB',
    name: 'Mobile App v2',
    description:
      'Second major release of the iOS and Android apps: offline mode, push notifications and a refreshed onboarding.',
    color: '#0ea5e9',
    icon: 'smartphone',
    status: 'ACTIVE',
    health: 'ON_TRACK',
    priority: 'URGENT',
    start: -84,
    due: 45,
    budget: 140000,
    owner: e('manager'),
    members: [
      [e('member'), 'CONTRIBUTOR'],
      [e('diego.alvarez'), 'CONTRIBUTOR'],
      [e('liam.obrien'), 'CONTRIBUTOR'],
      [e('aisha.okafor'), 'CONTRIBUTOR'],
      [e('noah.becker'), 'VIEWER'],
    ],
    stages: [
      ['To Do', 'TODO', '#64748b'],
      ['In Progress', 'IN_PROGRESS', '#3b82f6', 5],
      ['Code Review', 'REVIEW', '#f59e0b'],
      ['Done', 'DONE', '#22c55e'],
    ],
    labels: [
      ['iOS', '#6b7280'],
      ['Android', '#22c55e'],
      ['API', '#0ea5e9'],
      ['Bug', '#ef4444'],
    ],
    tasks: [
      'Offline sync for task list',
      'Push notification permission flow',
      'Redesign onboarding screens',
      'Biometric login (Face ID / fingerprint)',
      'Crash on Android 14 when rotating device',
      'Dark mode support',
      'Migrate to new REST API v3 endpoints',
      'Deep links from email notifications',
      'App Store screenshots and listing copy',
      'Reduce cold start time below 2s',
      'In-app feedback form',
      'Fix duplicate notifications on iOS',
      'Accessibility labels for VoiceOver',
      'Background refresh scheduling',
      'Upgrade React Native to latest',
      'Image upload compression',
      'Settings screen rework',
      'Beta release to TestFlight',
      'Analytics SDK update',
      'Release notes for v2.0',
    ],
  },
  {
    key: 'MKT',
    name: 'Q4 Marketing Campaign',
    description:
      'End-of-year campaign across social, email and paid channels, culminating in the December product webinar.',
    color: '#f43f5e',
    icon: 'megaphone',
    status: 'ACTIVE',
    health: 'OFF_TRACK',
    priority: 'HIGH',
    start: -45,
    due: 30,
    budget: 60000,
    owner: e('hana.suzuki'),
    members: [
      [e('maya.chen'), 'MANAGER'],
      [e('aisha.okafor'), 'CONTRIBUTOR'],
      [e('elena.petrova'), 'CONTRIBUTOR'],
      [e('guest'), 'VIEWER'],
    ],
    stages: [
      ['Ideas', 'TODO', '#94a3b8'],
      ['Planned', 'TODO', '#64748b'],
      ['In Production', 'IN_PROGRESS', '#3b82f6'],
      ['Approval', 'REVIEW', '#f59e0b'],
      ['Launched', 'DONE', '#22c55e'],
    ],
    labels: [
      ['Social', '#3b82f6'],
      ['Email', '#f59e0b'],
      ['Paid', '#ef4444'],
      ['Event', '#8b5cf6'],
    ],
    tasks: [
      'Campaign brief and key messages',
      'Holiday email sequence (5 emails)',
      'LinkedIn ad creatives',
      'Webinar landing page',
      'Book webinar speakers',
      'Customer testimonial videos',
      'Instagram content calendar',
      'Paid search keyword plan',
      'Press release draft',
      'Retargeting audience setup',
      'Partner co-marketing outreach',
      'Year-in-review blog post',
      'Budget tracking sheet',
      'Post-campaign report template',
    ],
  },
  {
    key: 'DMG',
    name: 'Data Migration',
    description:
      'Move customer data from the legacy Oracle warehouse to Postgres with zero downtime. Paused pending vendor contract.',
    color: '#f59e0b',
    icon: 'database',
    status: 'ON_HOLD',
    health: 'AT_RISK',
    priority: 'MEDIUM',
    start: -60,
    due: 60,
    budget: 50000,
    owner: e('noah.becker'),
    members: [
      [e('manager'), 'MANAGER'],
      [e('diego.alvarez'), 'CONTRIBUTOR'],
      [e('omar.haddad'), 'CONTRIBUTOR'],
    ],
    stages: [
      ['To Do', 'TODO', '#64748b'],
      ['In Progress', 'IN_PROGRESS', '#3b82f6'],
      ['Validation', 'REVIEW', '#f59e0b'],
      ['Done', 'DONE', '#22c55e'],
    ],
    labels: [
      ['ETL', '#0ea5e9'],
      ['Schema', '#8b5cf6'],
      ['Risk', '#ef4444'],
    ],
    tasks: [
      'Inventory legacy tables and owners',
      'Map Oracle types to Postgres',
      'Write ETL jobs for customer tables',
      'Row-count validation scripts',
      'Dry run on staging snapshot',
      'Rollback plan',
      'Performance test bulk load',
      'Data retention policy review',
      'Cutover runbook',
      'Stakeholder sign-off on schema',
      'Archive legacy reports',
      'Monitor replication lag',
    ],
  },
  {
    key: 'CPT',
    name: 'Customer Portal',
    description:
      'Self-service portal where customers manage billing, invoices, users and support tickets.',
    color: '#10b981',
    icon: 'layout',
    status: 'PLANNING',
    health: 'ON_TRACK',
    priority: 'MEDIUM',
    start: 7,
    due: 120,
    budget: 120000,
    owner: e('elena.petrova'),
    members: [
      [e('maya.chen'), 'MANAGER'],
      [e('member'), 'CONTRIBUTOR'],
      [e('diego.alvarez'), 'CONTRIBUTOR'],
      [e('aisha.okafor'), 'CONTRIBUTOR'],
    ],
    labels: [
      ['Auth', '#6366f1'],
      ['Billing', '#22c55e'],
      ['UX', '#ec4899'],
    ],
    tasks: [
      'Customer interviews (8 accounts)',
      'Portal requirements document',
      'SSO login with SAML',
      'Invoice history page',
      'Update payment method flow',
      'Team member management',
      'Support ticket list and detail',
      'Wireframes for dashboard',
      'Security review',
    ],
  },
  {
    key: 'INT',
    name: 'Internal Tools',
    description:
      'Small automation wins for the ops team: on-call bot, release dashboard and access requests.',
    color: '#8b5cf6',
    icon: 'wrench',
    status: 'COMPLETED',
    health: 'ON_TRACK',
    priority: 'LOW',
    start: -150,
    due: -20,
    budget: null,
    owner: e('member'),
    members: [
      [e('liam.obrien'), 'CONTRIBUTOR'],
      [e('noah.becker'), 'CONTRIBUTOR'],
      [e('omar.haddad'), 'CONTRIBUTOR'],
    ],
    labels: [
      ['Tooling', '#64748b'],
      ['Automation', '#14b8a6'],
    ],
    tasks: [
      'On-call rotation Slack bot',
      'Release dashboard',
      'Access request form',
      'Automate weekly metrics email',
      'Clean up unused CI pipelines',
      'Laptop provisioning script',
      'Expense report reminder bot',
      'Status page integration',
      'Runbook search tool',
      'Archive old Jira projects',
    ],
  },
];

/** Who stars which project (by email → project key). */
export const FAVORITES: [string, string][] = [
  [e('manager'), 'WEB'],
  [e('manager'), 'MOB'],
  [e('member'), 'WEB'],
  [e('admin'), 'CPT'],
  [e('hana.suzuki'), 'MKT'],
];
