import { DEFAULT_ROLE_PERMISSIONS } from '@/lib/permissions';
import type { SystemRole } from '@/types/api';
import type { RoleRecord, UserRecord } from '../db';
import type { Rng } from './rng';

export const DEMO_PASSWORD = 'Password123!';

const PEOPLE: [
  name: string,
  email: string,
  role: SystemRole,
  title: string,
  tz: string,
  active?: false,
][] = [
  ['Alex Morgan', 'admin@taskflow.test', 'ADMIN', 'Head of Operations', 'Europe/London'],
  ['Priya Shah', 'manager@taskflow.test', 'MANAGER', 'Engineering Manager', 'Asia/Kolkata'],
  ['Jordan Lee', 'member@taskflow.test', 'MEMBER', 'Frontend Engineer', 'America/New_York'],
  ['Sam Rivera', 'guest@taskflow.test', 'GUEST', 'External Consultant', 'America/Chicago'],
  ['Maya Chen', 'maya.chen@taskflow.test', 'MANAGER', 'Product Manager', 'America/Los_Angeles'],
  ['Diego Alvarez', 'diego.alvarez@taskflow.test', 'MEMBER', 'Backend Engineer', 'Europe/Madrid'],
  ['Aisha Okafor', 'aisha.okafor@taskflow.test', 'MEMBER', 'Product Designer', 'Africa/Lagos'],
  ['Liam O’Brien', 'liam.obrien@taskflow.test', 'MEMBER', 'QA Engineer', 'Europe/Dublin'],
  ['Hana Suzuki', 'hana.suzuki@taskflow.test', 'MEMBER', 'Marketing Lead', 'Asia/Tokyo'],
  ['Noah Becker', 'noah.becker@taskflow.test', 'MEMBER', 'Data Engineer', 'Europe/Berlin'],
  [
    'Elena Petrova',
    'elena.petrova@taskflow.test',
    'MANAGER',
    'Customer Success Manager',
    'Europe/Sofia',
  ],
  ['Omar Haddad', 'omar.haddad@taskflow.test', 'MEMBER', 'DevOps Engineer', 'Asia/Dubai', false],
];

const daysAgo = (now: Date, d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

export function seedUsers(rng: Rng, now: Date): UserRecord[] {
  return PEOPLE.map(([name, email, role, jobTitle, timezone, active], i) => {
    const createdAt = daysAgo(now, 240 - i * 6);
    return {
      id: rng.uuid(),
      email,
      name,
      avatarUrl: null,
      jobTitle,
      role,
      isActive: active ?? true,
      timezone,
      lastSeenAt: active === false ? daysAgo(now, 45) : daysAgo(now, rng.int(0, 3)),
      createdAt,
      updatedAt: createdAt,
      password: DEMO_PASSWORD,
      deletedAt: null,
    };
  });
}

const ROLE_INFO: Record<SystemRole, string> = {
  ADMIN: 'Full access to every project, user and setting',
  MANAGER: 'Runs projects and sees team reports',
  MEMBER: 'Creates projects and works on tasks',
  GUEST: 'Read-only access to projects they are invited to',
};

export function seedRoles(rng: Rng): RoleRecord[] {
  const system = (Object.keys(ROLE_INFO) as SystemRole[]).map((name) => ({
    id: rng.uuid(),
    name,
    description: ROLE_INFO[name],
    isSystem: true,
    permissions: [...DEFAULT_ROLE_PERMISSIONS[name]],
    deletedAt: null,
  }));
  const custom: RoleRecord = {
    id: rng.uuid(),
    name: 'Report Viewer',
    description: 'Custom role: can read roles and view reports',
    isSystem: false,
    permissions: ['role.read', 'report.view'],
    deletedAt: null,
  };
  return [...system, custom];
}
