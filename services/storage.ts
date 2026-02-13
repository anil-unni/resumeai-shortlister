import { JobRole, AppSettings } from '../types';

const KEYS = {
  SETTINGS: 'resumeai_settings',
  JOB_ROLES: 'resumeai_job_roles',
};

const DEFAULT_ROLES: JobRole[] = [
  {
    id: "frontend",
    title: "Frontend Developer",
    requiredSkills: "React, TypeScript, Tailwind CSS, Performance Optimization, Form Handling & Validation, Role-based UI Rendering, Mantine",
    minExperience: 4,
    customConditions: "Experience building complex dashboard applications. Experience handling large data tables (sorting, filtering, export). ERP or accounting system experience preferred. Understanding of financial or inventory workflows is a plus",
    createdAt: 1707800000000
  },
  {
    id: "backend",
    title: "Backend Developer",
    requiredSkills: "PostgreSQL, API Design (REST), Python, Database Schema Design, Transaction Management, Authentication & Authorization (RBAC), Query Optimization",
    minExperience: 4,
    customConditions: "Experience building financial or accounting systems. Strong understanding of relational databases. Experience handling high-volume transactional data. Knowledge of GST, taxation, or compliance logic is a plus",
    createdAt: 1707800000000
  },
  {
    id: "fullstack",
    title: "Full Stack Developer",
    requiredSkills: "React, TypeScript, PostgreSQL, API Development, Python",
    minExperience: 5,
    customConditions: "Experience building end-to-end ERP modules. Ability to design database and frontend architecture. Experience with accounting, inventory, HR, or billing modules. Product development experience preferred over service projects",
    createdAt: 1707800000000
  }
];

export const getSettings = (): AppSettings => {
  const stored = localStorage.getItem(KEYS.SETTINGS);
  return stored ? JSON.parse(stored) : { apiKey: '', provider: 'gemini', model: 'gemini-1.5-flash' };
};

export const saveSettings = (settings: AppSettings): void => {
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
};

export const getJobRoles = (): JobRole[] => {
  const stored = localStorage.getItem(KEYS.JOB_ROLES);
  if (!stored) {
    saveJobRoles(DEFAULT_ROLES);
    return DEFAULT_ROLES;
  }
  return JSON.parse(stored);
};

export const saveJobRoles = (roles: JobRole[]): void => {
  localStorage.setItem(KEYS.JOB_ROLES, JSON.stringify(roles));
};

export const addJobRole = (role: JobRole): void => {
  const roles = getJobRoles();
  roles.push(role);
  saveJobRoles(roles);
};

export const updateJobRole = (updatedRole: JobRole): void => {
  const roles = getJobRoles();
  const index = roles.findIndex((r) => r.id === updatedRole.id);
  if (index !== -1) {
    roles[index] = updatedRole;
    saveJobRoles(roles);
  }
};

export const deleteJobRole = (id: string): void => {
  const roles = getJobRoles();
  const filtered = roles.filter((r) => r.id !== id);
  saveJobRoles(filtered);
};