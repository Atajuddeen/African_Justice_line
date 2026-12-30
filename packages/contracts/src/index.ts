export enum RoleCode {
  // Global (1-3)
  GLOBAL_SUPER_ADMIN = 'GLOBAL_SUPER_ADMIN',
  GLOBAL_OPERATIONS_MANAGER = 'GLOBAL_OPERATIONS_MANAGER',
  TECHNICAL_ADMIN = 'TECHNICAL_ADMIN',

  // Country & Local (4-7)
  COUNTRY_ADMIN = 'COUNTRY_ADMIN',
  STATE_ADMIN = 'STATE_ADMIN',
  LGA_ADMIN = 'LGA_ADMIN',
  CITY_COORDINATOR = 'CITY_COORDINATOR',

  // Legal Operations (8-18)
  LEGAL_RESEARCH_OFFICER = 'LEGAL_RESEARCH_OFFICER',
  LEGAL_REVIEW_OFFICER = 'LEGAL_REVIEW_OFFICER',
  LAWYER_VERIFICATION_OFFICER = 'LAWYER_VERIFICATION_OFFICER',
  LAWYER_ONBOARDING_OFFICER = 'LAWYER_ONBOARDING_OFFICER',
  LAWYER_NETWORK_MANAGER = 'LAWYER_NETWORK_MANAGER',
  LEGAL_AID_COORDINATOR = 'LEGAL_AID_COORDINATOR',
  CASE_ASSIGNMENT_OFFICER = 'CASE_ASSIGNMENT_OFFICER',
  SAFEGUARDING_OFFICER = 'SAFEGUARDING_OFFICER',
  EVIDENCE_SECURITY_OFFICER = 'EVIDENCE_SECURITY_OFFICER',
  CUSTOMER_SUPPORT_OFFICER = 'CUSTOMER_SUPPORT_OFFICER',
  INDEPENDENT_COMPLAINT_REVIEWER = 'INDEPENDENT_COMPLAINT_REVIEWER',

  // External (19-24)
  CITIZEN = 'CITIZEN',
  LAWYER = 'LAWYER',
  LAW_STUDENT = 'LAW_STUDENT',
  LEGAL_RESEARCHER = 'LEGAL_RESEARCHER',
  ACADEMIC_RESEARCHER = 'ACADEMIC_RESEARCHER',
  INTERNATIONAL_LEGAL_EXPERT = 'INTERNATIONAL_LEGAL_EXPERT',
}

export const PRIVILEGED_ROLES: ReadonlySet<RoleCode> = new Set([
  RoleCode.GLOBAL_SUPER_ADMIN,
  RoleCode.GLOBAL_OPERATIONS_MANAGER,
  RoleCode.TECHNICAL_ADMIN,
  RoleCode.COUNTRY_ADMIN,
  RoleCode.STATE_ADMIN,
  RoleCode.LGA_ADMIN,
  RoleCode.LEGAL_REVIEW_OFFICER,
  RoleCode.LAWYER_VERIFICATION_OFFICER,
  RoleCode.SAFEGUARDING_OFFICER,
  RoleCode.EVIDENCE_SECURITY_OFFICER,
  RoleCode.INDEPENDENT_COMPLAINT_REVIEWER,
]);

export enum PermissionCode {
  // Global & Countries
  COUNTRY_MANAGE = 'country:manage',
  COUNTRY_VIEW = 'country:view',
  DIVISION_MANAGE = 'division:manage',
  DIVISION_VIEW = 'division:view',
  ROLE_MANAGE = 'role:manage',
  ROLE_ASSIGN_SUBORDINATE = 'role:assign_subordinate',
  USER_VIEW = 'user:view',
  USER_MANAGE = 'user:manage',
  SYSTEM_SETTINGS_MANAGE = 'system:settings:manage',
  SYSTEM_HEALTH_VIEW = 'system:health:view',
  AUDIT_VIEW_GLOBAL = 'audit:view:global',
  AUDIT_VIEW_TERRITORY = 'audit:view:territory',

  // Legal Sources
  LEGAL_SOURCE_SUBMIT = 'legal_source:submit',
  LEGAL_SOURCE_REVIEW = 'legal_source:review',
  LEGAL_SOURCE_APPROVE = 'legal_source:approve',
  LEGAL_SOURCE_SEARCH = 'legal_source:search',

  // Cases
  CASE_CREATE = 'case:create',
  CASE_VIEW_OWN = 'case:view:own',
  CASE_VIEW_ASSIGNED = 'case:view:assigned',
  CASE_VIEW_TERRITORY = 'case:view:territory',
  CASE_ASSIGN = 'case:assign',
  CASE_CLOSE_SERIOUS = 'case:close:serious',
  CASE_SAFEGUARDING_MANAGE = 'case:safeguarding:manage',
  CASE_DOCUMENT_UPLOAD = 'case:document:upload',
  CASE_DOCUMENT_ACCESS = 'case:document:access',

  // Lawyers & Referrals
  LAWYER_APPLY = 'lawyer:apply',
  LAWYER_VERIFY = 'lawyer:verify',
  LAWYER_NETWORK_MANAGE = 'lawyer:network:manage',
  REFERRAL_CREATE = 'referral:create',
  REFERRAL_RESPOND = 'referral:respond',
  COMPLAINT_SUBMIT = 'complaint:submit',
  COMPLAINT_REVIEW = 'complaint:review',

  // Communications & AI
  AI_ASSIST_USE = 'ai:assist:use',
  LEGAL_RESEARCH_USE = 'legal_research:use',
  MESSAGE_SEND = 'message:send',
  SUPPORT_TICKET_MANAGE = 'support:ticket:manage',
  CALL_SIMULATE = 'call:simulate',
  CALL_MANAGE = 'call:manage',

  // Dashboards & Reports
  DASHBOARD_GLOBAL = 'dashboard:global',
  DASHBOARD_COUNTRY = 'dashboard:country',
  DASHBOARD_STATE = 'dashboard:state',
  DASHBOARD_LOCAL = 'dashboard:local',
  REPORT_EXPORT = 'report:export',
}

export enum CaseStatus {
  NEW = 'NEW',
  INTAKE = 'INTAKE',
  AWAITING_INFORMATION = 'AWAITING_INFORMATION',
  SOURCE_REVIEW = 'SOURCE_REVIEW',
  HUMAN_REVIEW = 'HUMAN_REVIEW',
  LAWYER_MATCHING = 'LAWYER_MATCHING',
  REFERRED = 'REFERRED',
  LAWYER_ACCEPTED = 'LAWYER_ACCEPTED',
  ACTIVE = 'ACTIVE',
  AWAITING_EXTERNAL_ACTION = 'AWAITING_EXTERNAL_ACTION',
  FOLLOW_UP_DUE = 'FOLLOW_UP_DUE',
  RESOLVED = 'RESOLVED',
  CLOSED_AFTER_HUMAN_REVIEW = 'CLOSED_AFTER_HUMAN_REVIEW',
  REOPENED = 'REOPENED',
}

export enum LegalSourceStatus {
  SUBMITTED = 'SUBMITTED',
  AUTHENTICATING = 'AUTHENTICATING',
  UNDER_RESEARCH_REVIEW = 'UNDER_RESEARCH_REVIEW',
  AWAITING_INDEPENDENT_APPROVAL = 'AWAITING_INDEPENDENT_APPROVAL',
  AWAITING_SECOND_APPROVAL = 'AWAITING_SECOND_APPROVAL',
  PUBLISHED_VERIFIED = 'PUBLISHED_VERIFIED',
  REJECTED = 'REJECTED',
  SUPERSEDED = 'SUPERSEDED',
  REPEALED = 'REPEALED',
  UNVERIFIED_TEST_DATA = 'UNVERIFIED_TEST_DATA',
}

export interface AuthUserContext {
  userId: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  roles: RoleCode[];
  permissions: PermissionCode[];
  mfaVerified: boolean;
  territories: Array<{
    countryId: string;
    divisionId: string | null;
    levelRank: number;
  }>;
}
