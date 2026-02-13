export interface JobRole {
  id: string;
  title: string;
  description?: string; // Full Job Description
  location?: string;
  salaryRange?: string; // e.g. "$100k - $120k"
  workMode?: 'Remote' | 'On-site' | 'Hybrid';
  requiredSkills: string;
  minExperience: number;
  customConditions: string;
  createdAt: number;
}

export enum CandidateStatus {
  SELECTED = 'Selected',
  WAITLIST = 'Waitlist',
  REJECTED = 'Rejected',
  PENDING = 'Pending'
}

export interface CandidateAnalysis {
  name: string;
  email: string;
  contact: string;
  linkedin?: string;
  location?: string;
  currentCompany?: string;
  currentDesignation?: string;
  education?: string;
  gender?: string; // e.g. Male, Female, Other
  socialLinks?: string[]; // e.g. GitHub, Portfolio
  projects?: { name: string; description: string }[]; // List of key projects
  experienceSummary: string;
  yearsOfExperience: number;
  skills: string[];
  remarks: string;
  score: number;
  status: CandidateStatus;
}

export interface Candidate {
  id: string;
  fileName: string;
  jobRoleId: string;
  analysis: CandidateAnalysis | null;
  rawText?: string;
  error?: string;
  isProcessing: boolean;
  uploadedAt: number;
}

export interface AppSettings {
  apiKey: string; // Gemini API Key
  groqApiKey?: string;
  provider: 'gemini' | 'groq';
  model: string;
}
