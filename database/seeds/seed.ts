import * as crypto from 'node:crypto';
import * as path from 'node:path';
import * as dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { PermissionCode, RoleCode } from '@justiceline/contracts';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

const ROLE_DEFINITIONS: Array<{
  code: RoleCode;
  name: string;
  category: string;
  hierarchyRank: number;
  requiresMfa: boolean;
  permissions: PermissionCode[];
}> = [
  {
    code: RoleCode.GLOBAL_SUPER_ADMIN,
    name: 'Global Super Administrator',
    category: 'GLOBAL',
    hierarchyRank: 1,
    requiresMfa: true,
    permissions: Object.values(PermissionCode),
  },
  {
    code: RoleCode.GLOBAL_OPERATIONS_MANAGER,
    name: 'Global Operations Manager',
    category: 'GLOBAL',
    hierarchyRank: 2,
    requiresMfa: true,
    permissions: [
      PermissionCode.COUNTRY_VIEW,
      PermissionCode.DIVISION_VIEW,
      PermissionCode.USER_VIEW,
      PermissionCode.SYSTEM_HEALTH_VIEW,
      PermissionCode.AUDIT_VIEW_GLOBAL,
      PermissionCode.DASHBOARD_GLOBAL,
      PermissionCode.REPORT_EXPORT,
    ],
  },
  {
    code: RoleCode.TECHNICAL_ADMIN,
    name: 'Technical Administrator',
    category: 'GLOBAL',
    hierarchyRank: 3,
    requiresMfa: true,
    permissions: [
      PermissionCode.SYSTEM_SETTINGS_MANAGE,
      PermissionCode.SYSTEM_HEALTH_VIEW,
      PermissionCode.AUDIT_VIEW_GLOBAL,
      PermissionCode.DASHBOARD_GLOBAL,
    ],
  },
  {
    code: RoleCode.COUNTRY_ADMIN,
    name: 'Country Administrator',
    category: 'TERRITORY',
    hierarchyRank: 10,
    requiresMfa: true,
    permissions: [
      PermissionCode.COUNTRY_VIEW,
      PermissionCode.DIVISION_MANAGE,
      PermissionCode.DIVISION_VIEW,
      PermissionCode.ROLE_ASSIGN_SUBORDINATE,
      PermissionCode.USER_VIEW,
      PermissionCode.AUDIT_VIEW_TERRITORY,
      PermissionCode.LEGAL_SOURCE_SUBMIT,
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.CASE_VIEW_TERRITORY,
      PermissionCode.CASE_ASSIGN,
      PermissionCode.LAWYER_NETWORK_MANAGE,
      PermissionCode.SUPPORT_TICKET_MANAGE,
      PermissionCode.DASHBOARD_COUNTRY,
      PermissionCode.REPORT_EXPORT,
    ],
  },
  {
    code: RoleCode.STATE_ADMIN,
    name: 'State / Province Administrator',
    category: 'TERRITORY',
    hierarchyRank: 20,
    requiresMfa: true,
    permissions: [
      PermissionCode.COUNTRY_VIEW,
      PermissionCode.DIVISION_MANAGE,
      PermissionCode.DIVISION_VIEW,
      PermissionCode.ROLE_ASSIGN_SUBORDINATE,
      PermissionCode.AUDIT_VIEW_TERRITORY,
      PermissionCode.LEGAL_SOURCE_SUBMIT,
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.CASE_VIEW_TERRITORY,
      PermissionCode.CASE_ASSIGN,
      PermissionCode.DASHBOARD_STATE,
    ],
  },
  {
    code: RoleCode.LGA_ADMIN,
    name: 'LGA / District Administrator',
    category: 'TERRITORY',
    hierarchyRank: 30,
    requiresMfa: true,
    permissions: [
      PermissionCode.DIVISION_VIEW,
      PermissionCode.LEGAL_SOURCE_SUBMIT,
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.CASE_VIEW_TERRITORY,
      PermissionCode.CASE_ASSIGN,
      PermissionCode.DASHBOARD_LOCAL,
    ],
  },
  {
    code: RoleCode.CITY_COORDINATOR,
    name: 'City / Local Coordinator',
    category: 'TERRITORY',
    hierarchyRank: 40,
    requiresMfa: false,
    permissions: [
      PermissionCode.DIVISION_VIEW,
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.CASE_VIEW_TERRITORY,
      PermissionCode.DASHBOARD_LOCAL,
    ],
  },
  {
    code: RoleCode.LEGAL_RESEARCH_OFFICER,
    name: 'Legal Research Officer',
    category: 'LEGAL_OPS',
    hierarchyRank: 50,
    requiresMfa: false,
    permissions: [
      PermissionCode.LEGAL_SOURCE_SUBMIT,
      PermissionCode.LEGAL_SOURCE_REVIEW,
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.LEGAL_RESEARCH_USE,
      PermissionCode.AI_ASSIST_USE,
    ],
  },
  {
    code: RoleCode.LEGAL_REVIEW_OFFICER,
    name: 'Legal Review Officer',
    category: 'LEGAL_OPS',
    hierarchyRank: 45,
    requiresMfa: true,
    permissions: [
      PermissionCode.LEGAL_SOURCE_REVIEW,
      PermissionCode.LEGAL_SOURCE_APPROVE,
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.LEGAL_RESEARCH_USE,
    ],
  },
  {
    code: RoleCode.LAWYER_VERIFICATION_OFFICER,
    name: 'Lawyer Verification Officer',
    category: 'LEGAL_OPS',
    hierarchyRank: 45,
    requiresMfa: true,
    permissions: [
      PermissionCode.LAWYER_VERIFY,
      PermissionCode.LAWYER_NETWORK_MANAGE,
    ],
  },
  {
    code: RoleCode.LAWYER_ONBOARDING_OFFICER,
    name: 'Lawyer Onboarding Officer',
    category: 'LEGAL_OPS',
    hierarchyRank: 55,
    requiresMfa: false,
    permissions: [PermissionCode.LAWYER_NETWORK_MANAGE],
  },
  {
    code: RoleCode.LAWYER_NETWORK_MANAGER,
    name: 'Lawyer Network Manager',
    category: 'LEGAL_OPS',
    hierarchyRank: 50,
    requiresMfa: false,
    permissions: [
      PermissionCode.LAWYER_NETWORK_MANAGE,
      PermissionCode.REFERRAL_CREATE,
    ],
  },
  {
    code: RoleCode.LEGAL_AID_COORDINATOR,
    name: 'Legal Aid Coordinator',
    category: 'LEGAL_OPS',
    hierarchyRank: 55,
    requiresMfa: false,
    permissions: [
      PermissionCode.CASE_VIEW_ASSIGNED,
      PermissionCode.REFERRAL_CREATE,
    ],
  },
  {
    code: RoleCode.CASE_ASSIGNMENT_OFFICER,
    name: 'Case Assignment Officer',
    category: 'LEGAL_OPS',
    hierarchyRank: 50,
    requiresMfa: false,
    permissions: [
      PermissionCode.CASE_VIEW_TERRITORY,
      PermissionCode.CASE_ASSIGN,
      PermissionCode.REFERRAL_CREATE,
    ],
  },
  {
    code: RoleCode.SAFEGUARDING_OFFICER,
    name: 'Safeguarding Officer',
    category: 'LEGAL_OPS',
    hierarchyRank: 45,
    requiresMfa: true,
    permissions: [
      PermissionCode.CASE_VIEW_ASSIGNED,
      PermissionCode.CASE_CLOSE_SERIOUS,
      PermissionCode.CASE_SAFEGUARDING_MANAGE,
      PermissionCode.SUPPORT_TICKET_MANAGE,
    ],
  },
  {
    code: RoleCode.EVIDENCE_SECURITY_OFFICER,
    name: 'Evidence Security Officer',
    category: 'LEGAL_OPS',
    hierarchyRank: 45,
    requiresMfa: true,
    permissions: [
      PermissionCode.CASE_DOCUMENT_ACCESS,
      PermissionCode.AUDIT_VIEW_TERRITORY,
    ],
  },
  {
    code: RoleCode.CUSTOMER_SUPPORT_OFFICER,
    name: 'Customer Support Officer',
    category: 'LEGAL_OPS',
    hierarchyRank: 60,
    requiresMfa: false,
    permissions: [
      PermissionCode.CASE_VIEW_ASSIGNED,
      PermissionCode.CASE_CLOSE_SERIOUS,
      PermissionCode.MESSAGE_SEND,
      PermissionCode.SUPPORT_TICKET_MANAGE,
      PermissionCode.CALL_SIMULATE,
      PermissionCode.CALL_MANAGE,
    ],
  },
  {
    code: RoleCode.INDEPENDENT_COMPLAINT_REVIEWER,
    name: 'Independent Complaint Reviewer',
    category: 'LEGAL_OPS',
    hierarchyRank: 45,
    requiresMfa: true,
    permissions: [PermissionCode.COMPLAINT_REVIEW],
  },
  {
    code: RoleCode.CITIZEN,
    name: 'Citizen / Client',
    category: 'EXTERNAL',
    hierarchyRank: 100,
    requiresMfa: false,
    permissions: [
      PermissionCode.COUNTRY_VIEW,
      PermissionCode.DIVISION_VIEW,
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.CASE_CREATE,
      PermissionCode.CASE_VIEW_OWN,
      PermissionCode.CASE_DOCUMENT_UPLOAD,
      PermissionCode.CASE_DOCUMENT_ACCESS,
      PermissionCode.AI_ASSIST_USE,
      PermissionCode.MESSAGE_SEND,
      PermissionCode.COMPLAINT_SUBMIT,
      PermissionCode.CALL_SIMULATE,
    ],
  },
  {
    code: RoleCode.LAWYER,
    name: 'Lawyer',
    category: 'EXTERNAL',
    hierarchyRank: 90,
    requiresMfa: false,
    permissions: [
      PermissionCode.COUNTRY_VIEW,
      PermissionCode.DIVISION_VIEW,
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.LEGAL_RESEARCH_USE,
      PermissionCode.AI_ASSIST_USE,
      PermissionCode.LAWYER_APPLY,
      PermissionCode.REFERRAL_RESPOND,
      PermissionCode.CASE_VIEW_ASSIGNED,
      PermissionCode.CASE_DOCUMENT_ACCESS,
      PermissionCode.MESSAGE_SEND,
    ],
  },
  {
    code: RoleCode.LAW_STUDENT,
    name: 'Law Student',
    category: 'EXTERNAL',
    hierarchyRank: 95,
    requiresMfa: false,
    permissions: [
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.LEGAL_RESEARCH_USE,
      PermissionCode.AI_ASSIST_USE,
    ],
  },
  {
    code: RoleCode.LEGAL_RESEARCHER,
    name: 'Legal Researcher',
    category: 'EXTERNAL',
    hierarchyRank: 90,
    requiresMfa: false,
    permissions: [
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.LEGAL_RESEARCH_USE,
      PermissionCode.AI_ASSIST_USE,
    ],
  },
  {
    code: RoleCode.ACADEMIC_RESEARCHER,
    name: 'Academic Researcher',
    category: 'EXTERNAL',
    hierarchyRank: 90,
    requiresMfa: false,
    permissions: [
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.LEGAL_RESEARCH_USE,
      PermissionCode.AI_ASSIST_USE,
    ],
  },
  {
    code: RoleCode.INTERNATIONAL_LEGAL_EXPERT,
    name: 'International Legal Expert',
    category: 'EXTERNAL',
    hierarchyRank: 85,
    requiresMfa: false,
    permissions: [
      PermissionCode.LEGAL_SOURCE_SEARCH,
      PermissionCode.LEGAL_RESEARCH_USE,
      PermissionCode.AI_ASSIST_USE,
      PermissionCode.LAWYER_APPLY,
      PermissionCode.REFERRAL_RESPOND,
    ],
  },
];

async function main() {
  if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEV_SEED !== 'true') {
    throw new Error('Refusing to run development seed outside development (ALLOW_DEV_SEED must be true).');
  }

  const devPassword = process.env.DEV_ADMIN_PASSWORD || 'JusticeLine!Dev2026';
  console.log('[Seed] Seeding JusticeLine Africa development database...');

  // 1. Permissions
  const permMap = new Map<string, string>();
  for (const code of Object.values(PermissionCode)) {
    const [mod] = code.split(':');
    const perm = await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code, module: mod, description: `Permission for ${code}` },
    });
    permMap.set(code, perm.id);
  }

  // 2. Roles & RolePermissions
  const roleMap = new Map<string, string>();
  for (const r of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: {
        name: r.name,
        category: r.category,
        hierarchyRank: r.hierarchyRank,
        requiresMfa: r.requiresMfa,
      },
      create: {
        code: r.code,
        name: r.name,
        category: r.category,
        hierarchyRank: r.hierarchyRank,
        requiresMfa: r.requiresMfa,
      },
    });
    roleMap.set(r.code, role.id);

    for (const pCode of r.permissions) {
      const pId = permMap.get(pCode);
      if (pId) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: pId } },
          update: {},
          create: { roleId: role.id, permissionId: pId },
        });
      }
    }
  }

  // 3. Countries & Administrative Hierarchies
  const nigeria = await prisma.country.upsert({
    where: { isoCode: 'NG' },
    update: { status: 'ACTIVE' },
    create: {
      isoCode: 'NG',
      name: 'Nigeria',
      officialName: 'Federal Republic of Nigeria',
      defaultLanguage: 'en',
      supportedLanguages: ['en', 'ha', 'yo', 'ig', 'pcm'],
      currencyCode: 'NGN',
      phonePrefix: '+234',
      status: 'ACTIVE',
      operationalSettings: { legalAidEnabled: true, frscModuleEnabled: true },
    },
  });

  const ghana = await prisma.country.upsert({
    where: { isoCode: 'GH' },
    update: { status: 'PILOT' },
    create: {
      isoCode: 'GH',
      name: 'Ghana',
      officialName: 'Republic of Ghana',
      defaultLanguage: 'en',
      supportedLanguages: ['en', 'tw', 'ee'],
      currencyCode: 'GHS',
      phonePrefix: '+233',
      status: 'PILOT',
      operationalSettings: { legalAidEnabled: true },
    },
  });

  // Nigeria Level Types
  const ngStateLvl = await prisma.administrativeLevelType.upsert({
    where: { countryId_levelRank: { countryId: nigeria.id, levelRank: 1 } },
    update: {},
    create: { countryId: nigeria.id, levelRank: 1, name: 'State', pluralName: 'States' },
  });
  const ngLgaLvl = await prisma.administrativeLevelType.upsert({
    where: { countryId_levelRank: { countryId: nigeria.id, levelRank: 2 } },
    update: {},
    create: { countryId: nigeria.id, levelRank: 2, name: 'Local Government Area', pluralName: 'LGAs' },
  });
  const ngCityLvl = await prisma.administrativeLevelType.upsert({
    where: { countryId_levelRank: { countryId: nigeria.id, levelRank: 3 } },
    update: {},
    create: { countryId: nigeria.id, levelRank: 3, name: 'City / Town', pluralName: 'Cities / Towns' },
  });

  // Ghana Level Types
  const ghRegionLvl = await prisma.administrativeLevelType.upsert({
    where: { countryId_levelRank: { countryId: ghana.id, levelRank: 1 } },
    update: {},
    create: { countryId: ghana.id, levelRank: 1, name: 'Region', pluralName: 'Regions' },
  });

  async function ensureDivision(params: {
    countryId: string;
    levelTypeId: string;
    parentDivisionId?: string;
    code: string;
    displayName: string;
    officialName: string;
  }) {
    const existing = await prisma.administrativeDivision.findFirst({
      where: { countryId: params.countryId, code: params.code },
    });
    if (existing) return existing;
    return prisma.administrativeDivision.create({ data: params });
  }

  const katsinaState = await ensureDivision({
    countryId: nigeria.id,
    levelTypeId: ngStateLvl.id,
    code: 'NG-KT',
    displayName: 'Katsina State',
    officialName: 'Katsina State',
  });
  const katsinaLga = await ensureDivision({
    countryId: nigeria.id,
    levelTypeId: ngLgaLvl.id,
    parentDivisionId: katsinaState.id,
    code: 'NG-KT-KTS',
    displayName: 'Katsina LGA',
    officialName: 'Katsina Local Government Area',
  });
  const dauraLga = await ensureDivision({
    countryId: nigeria.id,
    levelTypeId: ngLgaLvl.id,
    parentDivisionId: katsinaState.id,
    code: 'NG-KT-DAU',
    displayName: 'Daura LGA',
    officialName: 'Daura Local Government Area',
  });
  const katsinaCity = await ensureDivision({
    countryId: nigeria.id,
    levelTypeId: ngCityLvl.id,
    parentDivisionId: katsinaLga.id,
    code: 'NG-KT-KTS-CITY',
    displayName: 'Katsina',
    officialName: 'Katsina Metropolis',
  });

  const lagosState = await ensureDivision({
    countryId: nigeria.id,
    levelTypeId: ngStateLvl.id,
    code: 'NG-LA',
    displayName: 'Lagos State',
    officialName: 'Lagos State',
  });
  const ikejaLga = await ensureDivision({
    countryId: nigeria.id,
    levelTypeId: ngLgaLvl.id,
    parentDivisionId: lagosState.id,
    code: 'NG-LA-IKJ',
    displayName: 'Ikeja LGA',
    officialName: 'Ikeja Local Government Area',
  });
  await ensureDivision({
    countryId: nigeria.id,
    levelTypeId: ngCityLvl.id,
    parentDivisionId: ikejaLga.id,
    code: 'NG-LA-IKJ-CITY',
    displayName: 'Ikeja',
    officialName: 'Ikeja City',
  });

  await ensureDivision({
    countryId: ghana.id,
    levelTypeId: ghRegionLvl.id,
    code: 'GH-AA',
    displayName: 'Greater Accra Region',
    officialName: 'Greater Accra Region',
  });

  // 4. Helper to create development accounts
  async function ensureUser(opts: {
    email: string;
    phone: string;
    fullName: string;
    role: RoleCode;
    countryId?: string;
    divisionId?: string;
    scopeLevel?: 'COUNTRY' | 'STATE' | 'LGA' | 'CITY';
  }) {
    const existing = await prisma.user.findUnique({ where: { email: opts.email } });
    const user =
      existing ||
      (await prisma.user.create({
        data: {
          email: opts.email,
          phone: opts.phone,
          passwordHash: hashPassword(devPassword),
          status: 'ACTIVE',
          isTestAccount: true,
          profile: {
            create: {
              fullName: opts.fullName,
              displayName: opts.fullName,
              countryId: opts.countryId ?? nigeria.id,
              divisionId: opts.divisionId ?? null,
            },
          },
        },
      }));

    const roleId = roleMap.get(opts.role)!;
    await prisma.userRoleAssignment.upsert({
      where: { userId_roleId: { userId: user.id, roleId } },
      update: { status: 'ACTIVE' },
      create: { userId: user.id, roleId, status: 'ACTIVE' },
    });

    if (opts.countryId && opts.scopeLevel) {
      const existingTerr = await prisma.territoryAssignment.findFirst({
        where: { userId: user.id, countryId: opts.countryId, divisionId: opts.divisionId ?? null },
      });
      if (!existingTerr) {
        await prisma.territoryAssignment.create({
          data: {
            userId: user.id,
            countryId: opts.countryId,
            divisionId: opts.divisionId ?? null,
            scopeLevel: opts.scopeLevel,
          },
        });
      }
    }
    return user;
  }

  await ensureUser({
    email: 'global.admin@justiceline.local',
    phone: '+2348000000001',
    fullName: 'Global Super Administrator (Dev)',
    role: RoleCode.GLOBAL_SUPER_ADMIN,
  });

  await ensureUser({
    email: 'ng.admin@justiceline.local',
    phone: '+2348000000002',
    fullName: 'Nigeria Country Administrator (Dev)',
    role: RoleCode.COUNTRY_ADMIN,
    countryId: nigeria.id,
    scopeLevel: 'COUNTRY',
  });

  await ensureUser({
    email: 'gh.admin@justiceline.local',
    phone: '+2332000000002',
    fullName: 'Ghana Country Administrator (Dev)',
    role: RoleCode.COUNTRY_ADMIN,
    countryId: ghana.id,
    scopeLevel: 'COUNTRY',
  });

  await ensureUser({
    email: 'katsina.admin@justiceline.local',
    phone: '+2348000000003',
    fullName: 'Katsina State Administrator (Dev)',
    role: RoleCode.STATE_ADMIN,
    countryId: nigeria.id,
    divisionId: katsinaState.id,
    scopeLevel: 'STATE',
  });

  await ensureUser({
    email: 'katsina.lga@justiceline.local',
    phone: '+2348000000004',
    fullName: 'Katsina LGA Administrator (Dev)',
    role: RoleCode.LGA_ADMIN,
    countryId: nigeria.id,
    divisionId: katsinaLga.id,
    scopeLevel: 'LGA',
  });

  await ensureUser({
    email: 'katsina.city@justiceline.local',
    phone: '+2348000000005',
    fullName: 'Katsina City Coordinator (Dev)',
    role: RoleCode.CITY_COORDINATOR,
    countryId: nigeria.id,
    divisionId: katsinaCity.id,
    scopeLevel: 'CITY',
  });

  const researchOfficer = await ensureUser({
    email: 'research.officer@justiceline.local',
    phone: '+2348000000006',
    fullName: 'Legal Research Officer (Dev)',
    role: RoleCode.LEGAL_RESEARCH_OFFICER,
    countryId: nigeria.id,
    scopeLevel: 'COUNTRY',
  });

  await ensureUser({
    email: 'review.officer@justiceline.local',
    phone: '+2348000000007',
    fullName: 'Legal Review Officer (Dev)',
    role: RoleCode.LEGAL_REVIEW_OFFICER,
    countryId: nigeria.id,
    scopeLevel: 'COUNTRY',
  });

  await ensureUser({
    email: 'lawyer.verifier@justiceline.local',
    phone: '+2348000000008',
    fullName: 'Lawyer Verification Officer (Dev)',
    role: RoleCode.LAWYER_VERIFICATION_OFFICER,
    countryId: nigeria.id,
    scopeLevel: 'COUNTRY',
  });

  const supportOfficer = await ensureUser({
    email: 'support.officer@justiceline.local',
    phone: '+2348000000009',
    fullName: 'Customer Support Officer (Dev)',
    role: RoleCode.CUSTOMER_SUPPORT_OFFICER,
    countryId: nigeria.id,
    scopeLevel: 'COUNTRY',
  });

  await ensureUser({
    email: 'safeguarding.officer@justiceline.local',
    phone: '+2348000000014',
    fullName: 'Child Safeguarding Officer (Dev)',
    role: RoleCode.SAFEGUARDING_OFFICER,
    countryId: nigeria.id,
    scopeLevel: 'COUNTRY',
  });

  const citizen1 = await ensureUser({
    email: 'citizen.test@justiceline.local',
    phone: '+2348000000010',
    fullName: 'Amina Bello (Test Citizen)',
    role: RoleCode.CITIZEN,
    countryId: nigeria.id,
    divisionId: katsinaCity.id,
  });

  const citizen2 = await ensureUser({
    email: 'citizen2.test@justiceline.local',
    phone: '+2348000000013',
    fullName: 'Chidi Okafor (Test Citizen 2)',
    role: RoleCode.CITIZEN,
    countryId: nigeria.id,
    divisionId: ikejaLga.id,
  });

  const lawyerUser = await ensureUser({
    email: 'lawyer.test@justiceline.local',
    phone: '+2348000000011',
    fullName: 'Barr. Ibrahim Musa (Test Lawyer)',
    role: RoleCode.LAWYER,
    countryId: nigeria.id,
    divisionId: katsinaLga.id,
  });

  await ensureUser({
    email: 'researcher.test@justiceline.local',
    phone: '+2348000000012',
    fullName: 'Dr. Zainab Lawal (Test Researcher)',
    role: RoleCode.LEGAL_RESEARCHER,
    countryId: nigeria.id,
  });

  // 5. Sample Lawyer Profile
  const existingLawyer = await prisma.lawyer.findUnique({ where: { userId: lawyerUser.id } });
  if (!existingLawyer) {
    await prisma.lawyer.create({
      data: {
        lawyerCode: 'JL-LAW-000001',
        userId: lawyerUser.id,
        countryId: nigeria.id,
        divisionId: katsinaLga.id,
        fullLegalName: 'Barr. Ibrahim Musa (TEST PROFILE)',
        nationality: 'Nigerian',
        qualificationCountry: 'Nigeria',
        regulatorName: 'Nigerian Bar Association (NBA) — Test Record',
        registrationNumber: 'SCN/TEST/000123',
        practisingStatus: 'ACTIVE_VERIFIED_TEST',
        yearsOfExperience: 9,
        practiceJurisdictions: ['Nigeria', 'Katsina State'],
        localPracticeAuthorised: true,
        feeStructureNotes: 'Pro bono volunteer for qualifying urgent rights cases; private consultation otherwise.',
        verificationStatus: 'VERIFIED',
        isTestRecord: true,
        qualifications: {
          create: [
            {
              degreeTitle: 'LL.B (Hons) & B.L.',
              institution: 'Ahmadu Bello University / Nigerian Law School (Test Data)',
              yearAwarded: 2017,
              country: 'Nigeria',
            },
          ],
        },
        specialisations: {
          create: [
            { areaOfLaw: 'Fundamental Human Rights' },
            { areaOfLaw: 'Traffic & FRSC Disputes' },
            { areaOfLaw: 'Criminal Defence & Bail' },
          ],
        },
        languages: {
          create: [
            { languageCode: 'en', proficiency: 'FLUENT' },
            { languageCode: 'ha', proficiency: 'NATIVE' },
          ],
        },
        availability: {
          create: [{ isAcceptingCases: true, maxActiveCases: 10, currentLoad: 1 }],
        },
        serviceTypes: {
          create: [
            { serviceType: 'VOLUNTEER', feeDetails: 'No legal fee for qualifying legal aid referrals.' },
            { serviceType: 'PRIVATE', feeDetails: 'Agreed private consultation fee disclosed upfront.' },
          ],
        },
      },
    });
  }

  // 6. Institutions (Clearly marked TEST DATA)
  const existingInst = await prisma.institution.count({ where: { countryId: nigeria.id } });
  if (existingInst === 0) {
    await prisma.institution.createMany({
      data: [
        {
          countryId: nigeria.id,
          name: 'Nigeria Police Force (TEST DATA)',
          shortName: 'NPF',
          category: 'POLICE',
          enablingLawTitle: 'Nigeria Police Act 2020 (Verify official gazette)',
          mandateSummary: '[TEST DATA] Law enforcement, prevention and detection of crime, subject to constitutional safeguards.',
          statutoryLimits: '[TEST DATA] Arrest and detention require lawful grounds, prompt notification of rights, and judicial oversight.',
          complaintChannels: { channels: ['Police Complaint Response Unit (CRU)', 'National Human Rights Commission'] },
          isTestData: true,
        },
        {
          countryId: nigeria.id,
          name: 'Federal Road Safety Corps (TEST DATA)',
          shortName: 'FRSC',
          category: 'TRAFFIC',
          enablingLawTitle: 'Federal Road Safety Commission (Establishment) Act (Verify official gazette)',
          mandateSummary: '[TEST DATA] Road safety enforcement, traffic regulation, and accident response on federal highways.',
          statutoryLimits: '[TEST DATA] Must follow statutory notice/offence procedures; demands for cash bribes are unlawful.',
          complaintChannels: { channels: ['FRSC Call Centre', 'Servicom / Public Complaints Commission'] },
          isTestData: true,
        },
      ],
    });
  }

  // 7. Sample Legal Sources (Explicitly labelled UNVERIFIED TEST DATA)
  const existingSources = await prisma.legalSource.count();
  if (existingSources === 0) {
    await prisma.legalSource.create({
      data: {
        countryId: nigeria.id,
        jurisdictionLabel: 'Federal Republic of Nigeria',
        title: '[TEST DATA — UNVERIFIED] Fundamental Rights & Arrest Safeguards Excerpt',
        shortCitation: 'TEST-CONST-NG-CH4',
        instrumentType: 'CONSTITUTION',
        issuingAuthority: 'National Assembly / Official Gazette (Placeholder for Test Seed)',
        highImpact: true,
        isTestData: true,
        status: 'UNVERIFIED_TEST_DATA',
        submittedById: researchOfficer.id,
        versions: {
          create: {
            versionNumber: 1,
            isCurrent: true,
            changeSummary: 'Initial development test seed — NOT official verified law.',
            sections: {
              create: [
                {
                  sectionNumber: 'Test-Sec-35',
                  heading: 'Right to Personal Liberty (TEST DATA SUMMARY)',
                  bodyText:
                    '[UNVERIFIED TEST DATA] Every person is entitled to personal liberty. Any person arrested or detained must be informed promptly of the facts and grounds for arrest and has the right to consult a legal practitioner. Verify against the official gazetted Constitution before relying on this text.',
                  subjectTags: ['arrest', 'detention', 'police', 'liberty', 'bail'],
                  orderIndex: 1,
                },
                {
                  sectionNumber: 'Test-Sec-36',
                  heading: 'Right to Fair Hearing (TEST DATA SUMMARY)',
                  bodyText:
                    '[UNVERIFIED TEST DATA] In the determination of civil rights and obligations or criminal charges, a person is entitled to a fair hearing within a reasonable time by an independent court or tribunal.',
                  subjectTags: ['fair hearing', 'court', 'trial'],
                  orderIndex: 2,
                },
              ],
            },
          },
        },
      },
    });

    await prisma.legalSource.create({
      data: {
        countryId: nigeria.id,
        jurisdictionLabel: 'Federal Republic of Nigeria',
        title: '[TEST DATA — UNVERIFIED] Road Traffic & FRSC Procedure Reference',
        shortCitation: 'TEST-FRSC-ACT',
        instrumentType: 'ACT',
        issuingAuthority: 'Federal Republic of Nigeria (Placeholder for Test Seed)',
        highImpact: false,
        isTestData: true,
        status: 'UNVERIFIED_TEST_DATA',
        submittedById: researchOfficer.id,
        versions: {
          create: {
            versionNumber: 1,
            isCurrent: true,
            changeSummary: 'Initial development test seed — penalty amounts intentionally omitted until official gazette verification.',
            sections: {
              create: [
                {
                  sectionNumber: 'Test-FRSC-10',
                  heading: 'Traffic Stop, Documents & Notice of Offence (TEST DATA)',
                  bodyText:
                    '[UNVERIFIED TEST DATA] Road safety officers may inspect valid driving licences and vehicle particulars under statutory authority and issue official offence notices. Current fine schedules must always be retrieved from the latest verified gazetted regulation.',
                  subjectTags: ['frsc', 'traffic', 'driving licence', 'impoundment', 'roadworthiness'],
                  orderIndex: 1,
                },
              ],
            },
          },
        },
      },
    });
  }

  // 8. Sample Test Cases
  const existingCase = await prisma.clientCase.findUnique({ where: { caseReference: 'JL-NG-2026-000001' } });
  if (!existingCase) {
    const c1 = await prisma.clientCase.create({
      data: {
        caseReference: 'JL-NG-2026-000001',
        clientId: citizen1.id,
        countryId: nigeria.id,
        divisionId: katsinaCity.id,
        jurisdictionLabel: 'Nigeria / Katsina State / Katsina LGA / Katsina',
        incidentDate: new Date('2026-12-20T10:00:00Z'),
        incidentLocation: 'Katsina Ring Road (Test Location)',
        caseType: 'TRAFFIC_FRSC',
        title: '[TEST RECORD] Traffic Stop & Vehicle Particulars Dispute',
        summary: '[TEST RECORD] Citizen stopped during routine traffic check and requested clarification on lawful notice procedures.',
        preferredLanguage: 'en',
        urgencyLevel: 'STANDARD',
        isSeriousCase: false,
        status: 'INTAKE',
        isTestRecord: true,
        participants: {
          create: [
            { userId: citizen1.id, participantRole: 'CLIENT' },
            { userId: supportOfficer.id, participantRole: 'SUPPORT_OFFICER' },
          ],
        },
        events: {
          create: {
            actorId: citizen1.id,
            eventType: 'CASE_CREATED',
            description: 'Development test case created.',
          },
        },
        trafficIncidents: {
          create: {
            agencyName: 'FRSC',
            actionTaken: 'STOP',
            allegedOffence: 'Vehicle particulars verification (Test)',
            noticeOrReceipt: 'TEST-NOTICE-001',
            injuryOrDetention: false,
          },
        },
      },
    });

    await prisma.clientCase.create({
      data: {
        caseReference: 'JL-NG-2026-000002',
        clientId: citizen2.id,
        countryId: nigeria.id,
        divisionId: ikejaLga.id,
        jurisdictionLabel: 'Nigeria / Lagos State / Ikeja LGA',
        incidentDate: new Date('2026-12-22T15:30:00Z'),
        incidentLocation: 'Ikeja, Lagos (Test Location)',
        caseType: 'POLICE_DETENTION',
        title: '[TEST RECORD] Urgent Detention Rights Inquiry',
        summary: '[TEST RECORD] Family member detained beyond 24 hours without formal charge — flagged as serious case requiring human review.',
        preferredLanguage: 'en',
        urgencyLevel: 'HIGH',
        isSeriousCase: true,
        requiresHumanReview: true,
        status: 'HUMAN_REVIEW',
        isTestRecord: true,
        participants: {
          create: [{ userId: citizen2.id, participantRole: 'CLIENT' }],
        },
      },
    });

    await prisma.message.create({
      data: {
        caseId: c1.id,
        senderId: supportOfficer.id,
        channelType: 'CLIENT_SUPPORT',
        bodyText: 'Welcome to JusticeLine Africa protected case messaging. Your test case reference is JL-NG-2026-000001.',
      },
    });
  }

  // 9. Provider Integration Registry
  const providers = [
    {
      providerKey: 'GROQ',
      displayName: 'Groq AI Legal Reasoning',
      status: process.env.GROQ_API_KEY ? 'CONFIGURED' : 'UNCONFIGURED',
      configSummary: { model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile' },
    },
    {
      providerKey: 'TWILIO_VOICE',
      displayName: 'Twilio Programmable Voice',
      status: process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN ? 'CONFIGURED' : 'TEST_MODE',
      configSummary: { localSimulatorAvailable: true, callRecordingDefault: false },
    },
    {
      providerKey: 'OBJECT_STORAGE',
      displayName: 'Private Encrypted Object Storage',
      status: process.env.OBJECT_STORAGE_MODE === 's3' ? 'CONFIGURED' : 'TEST_MODE',
      configSummary: { mode: process.env.OBJECT_STORAGE_MODE || 'local', encryption: 'AES-256-GCM' },
    },
    {
      providerKey: 'TRANSLATION',
      displayName: 'English-Centred Legal Translation',
      status: process.env.GROQ_API_KEY ? 'CONFIGURED' : 'UNCONFIGURED',
      configSummary: { pivotLanguage: 'en', certifiedLegalTranslation: false },
    },
  ];
  for (const p of providers) {
    await prisma.providerIntegration.upsert({
      where: { providerKey: p.providerKey },
      update: { status: p.status, configSummary: p.configSummary, lastCheckedAt: new Date() },
      create: { ...p, lastCheckedAt: new Date() },
    });
  }

  // 10. Verified Referral Organisations (Clearly labelled TEST DATA) & Country Onboarding Checklists
  const existingOrgCount = await prisma.referralOrganisation.count();
  if (existingOrgCount === 0) {
    await prisma.referralOrganisation.createMany({
      data: [
        {
          countryId: nigeria.id,
          divisionId: katsinaState.id,
          name: 'Nigeria Legal Aid Network (TEST DATA)',
          serviceCategory: 'LEGAL_AID',
          locationLabel: 'Katsina State & Federal Capital Territory, Nigeria',
          officialContact: {
            email: 'legalaid.test@example.org',
            phone: '+234-800-000-0101 (Test)',
            website: 'https://example.org/legal-aid-test',
          },
          servicesDescription:
            '[TEST DATA] Free legal representation and rights advice for indigent citizens. Replace with verified official partner directory records before launch.',
          supportedLanguages: ['en', 'ha'],
          verificationStatus: 'VERIFIED',
          verifiedAt: new Date(),
          verificationEvidence: 'Development test seed — verify real partner MOU before production.',
          lastReviewedAt: new Date(),
          isTestData: true,
        },
        {
          countryId: nigeria.id,
          divisionId: katsinaState.id,
          name: 'SafeChild Africa Protection Desk (TEST DATA)',
          serviceCategory: 'CHILD_PROTECTION',
          locationLabel: 'Nigeria — National & Katsina State Desk',
          officialContact: {
            email: 'childprotection.test@example.org',
            helpline: '112 / National Emergency (Test Placeholder)',
            website: 'https://example.org/child-protection-test',
          },
          servicesDescription:
            '[TEST DATA] Child protection casework, family/guardian support, digital safety counselling, and safe referral coordination.',
          supportedLanguages: ['en', 'ha', 'yo', 'ig'],
          verificationStatus: 'VERIFIED',
          verifiedAt: new Date(),
          verificationEvidence: 'Development test seed — verify official child-protection accreditation before production.',
          lastReviewedAt: new Date(),
          isTestData: true,
        },
        {
          countryId: nigeria.id,
          name: 'Citizens Rights & Accountability Initiative (TEST DATA)',
          serviceCategory: 'HUMAN_RIGHTS',
          locationLabel: 'Lagos & Abuja, Nigeria',
          officialContact: {
            email: 'humanrights.test@example.org',
            website: 'https://example.org/human-rights-test',
          },
          servicesDescription:
            '[TEST DATA] Independent human rights documentation, unlawful detention monitoring, and public-interest referrals.',
          supportedLanguages: ['en', 'yo', 'ig', 'pcm'],
          verificationStatus: 'PENDING_VERIFICATION',
          isTestData: true,
        },
      ],
    });
  }

  await prisma.countryOnboardingChecklist.upsert({
    where: { countryId: nigeria.id },
    update: {},
    create: {
      countryId: nigeria.id,
      legalSourcesVerified: false,
      serviceDirectoriesVerified: false,
      childProtectionOrgsVerified: false,
      emergencyContactsVerified: true,
      languagesValidated: false,
      privacyRequirementsReviewed: true,
      emergencyContactsJson: {
        nationalEmergency: '112 (Nigeria National Emergency Number)',
        note: 'JusticeLine Africa is NOT an emergency dispatch service. Always call 112 or local emergency responders in immediate physical danger.',
      },
      privacyNotes: 'Nigeria Data Protection Act (NDPA) alignment review required before public production launch.',
      operationalApproved: false,
    },
  });

  await prisma.countryOnboardingChecklist.upsert({
    where: { countryId: ghana.id },
    update: {},
    create: {
      countryId: ghana.id,
      legalSourcesVerified: false,
      serviceDirectoriesVerified: false,
      childProtectionOrgsVerified: false,
      emergencyContactsVerified: false,
      languagesValidated: false,
      privacyRequirementsReviewed: false,
      emergencyContactsJson: {
        nationalEmergency: '112 / 999 (Verify official Ghana emergency numbers before launch)',
      },
      operationalApproved: false,
    },
  });

  console.log('[Seed] JusticeLine Africa development database seeded successfully.');
  console.log(`[Seed] Countries: Nigeria (Katsina State/LGA/City, Lagos State/Ikeja), Ghana (Greater Accra)`);
  console.log(`[Seed] Roles: ${ROLE_DEFINITIONS.length} roles, ${Object.values(PermissionCode).length} permissions.`);
  console.log(`[Seed] Daura LGA created for cross-LGA isolation tests: ${dauraLga.displayName}`);
}

main()
  .catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
