export type AccountRole = 'CANDIDATE' | 'RECRUITER' | 'ADMIN'
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP' | 'FREELANCE'
export type WorkMode = 'REMOTE' | 'HYBRID' | 'ONSITE'
export type ApplicationStatus = 'SUBMITTED' | 'IN_REVIEW' | 'SHORTLISTED' | 'INTERVIEW' | 'OFFERED' | 'REJECTED' | 'WITHDRAWN'

export interface UserSummary {
  id: string
  email: string
  fullName: string
  role: AccountRole
  active: boolean
}

export interface AuthResponse {
  accessToken: string
  refreshToken: string
  tokenType: 'Bearer'
  expiresAt: string
  user: UserSummary
}

export interface Company {
  id: string
  name: string
  slug: string
  description: string
  website: string | null
  industry: string | null
  headquartersCountry: string | null
  verified: boolean
  createdAt: string
}

export interface PortalCompany {
  company_id: string
  company_name: string
  company_description: string
  industry: string | null
  city: string
  website: string | null
  open_roles: number
}

export interface Job {
  id: string
  company: Company
  title: string
  description: string
  responsibilities: string | null
  city: string | null
  region: string | null
  country: string
  currency: string
  salaryMin: number | null
  salaryMax: number | null
  experienceMinYears: number | null
  experienceMaxYears: number | null
  employmentType: EmploymentType
  workMode: WorkMode
  status: 'OPEN' | 'CLOSED' | 'DRAFT' | 'PENDING_REVIEW'
  expiresAt: string | null
  requiredSkills: string[]
  createdAt: string
}

export interface PortalJob {
  job_id: string
  company_id: string
  company_name: string
  job_title: string
  description: string
  responsibilities: string | null
  city: string
  country: string
  location: string
  currency: string
  salary_min: number | null
  salary_max: number | null
  min_experience: number | null
  max_experience: number | null
  job_type: EmploymentType
  work_mode: WorkMode
  status: string
  skills: string
}

export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface ApiProblem {
  title?: string
  detail?: string
  error?: string
  errors?: Record<string, string>
}

export interface CandidateProfile {
  accountId: string
  headline: string | null
  summary: string | null
  city: string | null
  country: string | null
  experienceYears: number | null
  remotePreferred: boolean
  desiredCurrency: string | null
  desiredSalaryMin: number | null
  desiredSalaryMax: number | null
  skills: string[]
  updatedAt: string | null
}

export interface RecommendedJob {
  job: Job
  score: number
  matchedSkills: string[]
  missingSkills: string[]
  explanation: string
}

export function toPortalJob(job: Job): PortalJob {
  const location = [job.city, job.region, job.country].filter(Boolean).join(', ')
  return {
    job_id: job.id,
    company_id: job.company.id,
    company_name: job.company.name,
    job_title: job.title,
    description: job.description,
    responsibilities: job.responsibilities,
    city: job.city || job.country,
    country: job.country,
    location,
    currency: job.currency,
    salary_min: job.salaryMin,
    salary_max: job.salaryMax,
    min_experience: job.experienceMinYears,
    max_experience: job.experienceMaxYears,
    job_type: job.employmentType,
    work_mode: job.workMode,
    status: job.status,
    skills: job.requiredSkills.join(', '),
  }
}

export function toPortalCompany(company: Company, openRoles: number): PortalCompany {
  return {
    company_id: company.id,
    company_name: company.name,
    company_description: company.description,
    industry: company.industry,
    city: company.headquartersCountry || 'Global',
    website: company.website,
    open_roles: openRoles,
  }
}

export const platformApiBase = (import.meta.env.VITE_PLATFORM_API_BASE_URL || 'http://localhost:8080/api/v1').replace(/\/$/, '')

export async function platformRequest<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
  const response = await fetch(platformApiBase + path, {
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}),
      ...init.headers,
    },
  })
  const body = await response.json().catch(() => null) as ApiProblem | T | null
  if (!response.ok) {
    const problem = body as ApiProblem | null
    throw Object.assign(new Error(problem?.detail || problem?.error || problem?.title || 'Request failed (' + response.status + ')'), {
      status: response.status,
    })
  }
  return body as T
}

const request = platformRequest

export async function platformDownload(path: string, token: string, filename: string): Promise<void> {
  const response = await fetch(platformApiBase + path, { headers: { Authorization: 'Bearer ' + token } })
  if (!response.ok) throw new Error('Download unavailable')
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const json = (value: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(value) })

export const talentraApi = {
  login: (email: string, password: string) => request<AuthResponse>('/auth/login', json({ email, password })),
  register: (email: string, password: string, fullName: string, role: Exclude<AccountRole, 'ADMIN'>) =>
    request<AuthResponse>('/auth/register', json({ email, password, fullName, role })),
  refresh: (refreshToken: string) => request<AuthResponse>('/auth/refresh', json({ refreshToken })),
  companies: () => request<Company[]>('/companies'),
  company: (id: string) => request<Company>('/companies/' + encodeURIComponent(id)),
  jobs: (query: URLSearchParams = new URLSearchParams(), signal?: AbortSignal) =>
    request<Page<Job>>('/jobs' + (query.size ? '?' + query.toString() : ''), { signal }),
  job: (id: string) => request<Job>('/jobs/' + encodeURIComponent(id)),
  apply: (jobId: string, coverLetter: string, accessToken: string) =>
    request('/jobs/' + encodeURIComponent(jobId) + '/applications', json({ coverLetter }), accessToken),
  applications: (accessToken: string) => request('/applications', {}, accessToken),
  withdraw: (applicationId: string, accessToken: string) =>
    request('/applications/' + encodeURIComponent(applicationId) + '/withdraw', { method: 'PATCH' }, accessToken),
  profile: (accessToken: string) => request<CandidateProfile>('/candidates/me/profile', {}, accessToken),
  updateProfile: (profile: Omit<CandidateProfile, 'accountId' | 'updatedAt'>, accessToken: string) =>
    request<CandidateProfile>('/candidates/me/profile', { method: 'PUT', body: JSON.stringify(profile) }, accessToken),
  recommendations: (accessToken: string, size = 20) =>
    request<RecommendedJob[]>('/recommendations/jobs?size=' + size, {}, accessToken),
}
