import { Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { RoleCode } from '@justiceline/contracts';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { hashPassword, sha256Hex } from '../../common/crypto.util';
import { normalizeAfricanPhone } from '../../common/phone.util';

@Injectable()
export class UssdService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async ensurePhoneUser(phoneRaw: string, countryId: string, lang = 'en') {
    const normalized = normalizeAfricanPhone(phoneRaw);
    const phoneHash = sha256Hex(normalized);
    const syntheticPhone = `phone-hash:${phoneHash.slice(0, 16)}`;
    let user = await this.prisma.user.findUnique({ where: { phone: syntheticPhone } });
    if (!user) {
      const citizenRole = await this.prisma.role.findUnique({ where: { code: RoleCode.CITIZEN } });
      user = await this.prisma.user.create({
        data: {
          phone: syntheticPhone,
          passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
          preferredLanguage: lang,
          profile: {
            create: {
              fullName: 'Community Phone Caller (Zero-Internet)',
              countryId,
              safeContactMethod: 'PHONE',
            },
          },
          ...(citizenRole ? { roleAssignments: { create: { roleId: citizenRole.id } } } : {}),
        },
      });
    }
    return { user, callerIdCode: `JL-CLR-${phoneHash.slice(0, 8).toUpperCase()}` };
  }

  private async createSurvivorUrgentRecord(params: {
    phoneNumber: string;
    category: 'CHILD_SEXUAL_VIOLENCE' | 'VULNERABLE_ADULT_GBV' | 'POWER_IMBALANCE_INJUSTICE' | 'CALLBACK_REQUEST';
    language: string;
    note: string;
    powerImbalanceFlag?: boolean;
  }) {
    const country =
      (await this.prisma.country.findUnique({ where: { isoCode: 'NG' } })) ||
      (await this.prisma.country.findFirst());
    if (!country) return { reference: 'PENDING', callerIdCode: 'JL-CLR-00000000' };

    const { user, callerIdCode } = await this.ensurePhoneUser(
      params.phoneNumber,
      country.id,
      params.language,
    );

    if (params.category === 'CHILD_SEXUAL_VIOLENCE') {
      const count = await this.prisma.childProtectionCase.count({ where: { countryId: country.id } });
      const ref = `JL-CP-${country.isoCode}-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;
      await this.prisma.childProtectionCase.create({
        data: {
          safeguardingReference: ref,
          reporterUserId: user.id,
          countryId: country.id,
          triageLevel: 'IMMEDIATE_DANGER',
          reporterType: 'TRUSTED_ADULT',
          ageBracket: 'UNSPECIFIED',
          category: 'ABUSE_NEGLECT',
          summary: `[USSD/SMS ZERO-DATA SURVIVOR ALERT | ${callerIdCode}${params.powerImbalanceFlag ? ' | POWER-IMBALANCE ANTI-SUPPRESSION FLAG' : ''}] ${params.note}`,
          dataClassification: 'HIGHLY_SENSITIVE_SAFEGUARDING',
          emergencyWarningAcknowledged: true,
          requiresHumanEscalation: true,
          humanEscalatedAt: new Date(),
          resolutionStatus: 'HUMAN_REVIEW',
          events: {
            create: {
              actorId: user.id,
              eventType: 'USSD_SURVIVOR_IMMEDIATE_ESCALATION',
              notes:
                'Zero-data USSD/SMS urgent child sexual violence alert. Requires immediate human Safeguarding Officer callback, free medical/72h PEP referral, and independent legal aid.',
            },
          },
        },
      });
      await this.audit.log({
        actorId: user.id,
        countryId: country.id,
        action: 'USSD_CHILD_SURVIVOR_ESCALATED',
        resourceType: 'CHILD_PROTECTION_CASE',
        resourceId: ref,
        metadata: { callerIdCode, powerImbalanceFlag: Boolean(params.powerImbalanceFlag) },
      });
      return { reference: ref, callerIdCode };
    }

    const count = await this.prisma.clientCase.count({ where: { countryId: country.id } });
    const ref = `JL-${country.isoCode}-${new Date().getFullYear()}-${String(count + 1).padStart(6, '0')}`;
    const c = await this.prisma.clientCase.create({
      data: {
        caseReference: ref,
        clientId: user.id,
        countryId: country.id,
        caseType:
          params.category === 'VULNERABLE_ADULT_GBV' ? 'RIGHTS_VIOLATION' : 'GENERAL',
        title:
          params.category === 'VULNERABLE_ADULT_GBV'
            ? `Urgent Vulnerable Adult / GBV Protection (${callerIdCode})`
            : `Zero-Data Community Voice Callback (${callerIdCode})`,
        summary: `[USSD/SMS ZERO-DATA | ${callerIdCode}${params.powerImbalanceFlag ? ' | POWER-IMBALANCE OVERSIGHT' : ''}] ${params.note}`,
        preferredLanguage: params.language,
        safeContactPref: 'PHONE',
        urgencyLevel: 'EMERGENCY',
        isSeriousCase: true,
        requiresHumanReview: true,
        status: 'HUMAN_REVIEW',
        participants: { create: [{ userId: user.id, participantRole: 'CLIENT' }] },
        safeguardingRecords: {
          create: {
            flaggedById: user.id,
            riskCategory:
              params.category === 'VULNERABLE_ADULT_GBV' ? 'DOMESTIC_VIOLENCE' : 'DISTRESS',
            severity: 'CRITICAL',
            discreetContactOnly: true,
            autoReportingBlocked: true,
            notes: params.powerImbalanceFlag
              ? 'Power-imbalance / poverty suppression risk flagged: route to independent free legal aid & senior safeguarding oversight.'
              : 'Zero-data USSD/SMS community protection escalation.',
          },
        },
      },
    });
    return { reference: c.caseReference, callerIdCode };
  }

  /**
   * Zero-Data USSD (*384*...#) Interactive Menu Handler
   * Compatible with Africa's Talking, 9bits Technologies, Infobip, and Termii USSD gateways.
   * Returns standard "CON ..." (continue session) or "END ..." (end session) plain text.
   */
  async handleUssdWebhook(body: {
    sessionId?: string;
    serviceCode?: string;
    phoneNumber?: string;
    text?: string;
  }): Promise<string> {
    const phone = body.phoneNumber || 'unknown';
    const rawText = (body.text || '').trim();
    const parts = rawText ? rawText.split('*') : [];

    // Main Menu (Level 0)
    if (parts.length === 0) {
      return [
        'CON JusticeLine Africa (Free & Private)',
        'Not emergency dispatch: dial 112 in immediate danger.',
        '1. Child Rape / Sexual Assault Help',
        '2. Vulnerable Woman / GBV / Mental-Health Abuse',
        '3. Police / FRSC / Unlawful Arrest Help',
        '4. Request Free Voice Callback (Hausa/Local)',
        '5. Poverty / Powerful Perpetrator Protection',
        '6. Connect to Verified Lawyer & Human Rights in My Area',
      ].join('\n');
    }

    const choice = parts[0];

    // 1. Child Rape / Sexual Assault Survivor Pathway
    if (choice === '1') {
      if (parts.length === 1) {
        return [
          'CON Child Sexual Assault / Rape Support:',
          '1. Urgent Help + Free Medical/Legal Callback',
          '2. Perpetrator is Rich/Powerful (Independent Help)',
          '3. Urgent 72-Hour Medical Safety Advice',
        ].join('\n');
      }
      if (parts[1] === '3') {
        return [
          'END URGENT MEDICAL SAFETY:',
          '1. Get to a clinic/hospital within 72 hours for free PEP & care.',
          '2. Do not wash away evidence if safe.',
          '3. Dial 112 if in immediate danger.',
          'Dial again & press 1*1 for free lawyer & safeguarding officer callback.',
        ].join('\n');
      }
      const powerFlag = parts[1] === '2';
      const created = await this.createSurvivorUrgentRecord({
        phoneNumber: phone,
        category: 'CHILD_SEXUAL_VIOLENCE',
        language: 'en',
        powerImbalanceFlag: powerFlag,
        note: powerFlag
          ? 'Child sexual assault report with powerful perpetrator suppression risk.'
          : 'Urgent child sexual assault / rape support & callback request.',
      });
      return [
        'END SAFE REPORT LOGGED (FREE & PRIVATE):',
        `Ref: ${created.reference}`,
        `Caller ID: ${created.callerIdCode}`,
        'A human Safeguarding Officer & free Legal Aid partner will call you safely.',
        'Urgent: Seek hospital care within 72h & dial 112 if in immediate danger.',
      ].join('\n');
    }

    // 2. Vulnerable Woman / Mental Health Disability / GBV Protection
    if (choice === '2') {
      const created = await this.createSurvivorUrgentRecord({
        phoneNumber: phone,
        category: 'VULNERABLE_ADULT_GBV',
        language: 'en',
        powerImbalanceFlag: true,
        note: 'Urgent protection request for vulnerable woman / mental-health abuse / gender-based violence.',
      });
      return [
        'END VULNERABLE ADULT & GBV PROTECTION LOGGED:',
        `Ref: ${created.reference}`,
        `Caller ID: ${created.callerIdCode}`,
        'Abuse of vulnerable women or persons with mental health conditions is a serious crime.',
        'A human Safeguarding & Free Legal Aid officer has been alerted to call you.',
      ].join('\n');
    }

    // 3. Police / FRSC / Unlawful Arrest Help
    if (choice === '3') {
      const created = await this.createSurvivorUrgentRecord({
        phoneNumber: phone,
        category: 'CALLBACK_REQUEST',
        language: 'en',
        note: 'Community USSD request for Police / FRSC / unlawful detention rights assistance.',
      });
      return [
        'END RIGHTS & LEGAL AID REQUEST LOGGED:',
        `Ref: ${created.reference}`,
        'Stay calm. Do not obstruct officers. Ask for lawful grounds and official notice.',
        'A human Legal Support Officer will call you back.',
      ].join('\n');
    }

    // 4. Request Free Voice Callback in Local Language (For Non-Literate Callers)
    if (choice === '4') {
      if (parts.length === 1) {
        return [
          'CON Choose Language for Free Voice Callback:',
          '1. Hausa',
          '2. Yoruba',
          '3. Igbo',
          '4. Nigerian Pidgin',
          '5. English',
        ].join('\n');
      }
      const langMap: Record<string, string> = { '1': 'ha', '2': 'yo', '3': 'ig', '4': 'pcm', '5': 'en' };
      const lang = langMap[parts[1]] || 'ha';
      const created = await this.createSurvivorUrgentRecord({
        phoneNumber: phone,
        category: 'CALLBACK_REQUEST',
        language: lang,
        note: `Caller requested a free spoken voice callback in language=${lang} (no reading/writing required).`,
      });
      return [
        'END FREE VOICE CALLBACK SCHEDULED:',
        `Ref: ${created.reference}`,
        `Language: ${lang.toUpperCase()}`,
        'You do not need to read or write. Our officer will call you and speak in your language.',
      ].join('\n');
    }

    // 5. Poverty / Powerful Perpetrator Independent Protection
    if (choice === '5') {
      const created = await this.createSurvivorUrgentRecord({
        phoneNumber: phone,
        category: 'VULNERABLE_ADULT_GBV',
        language: 'en',
        powerImbalanceFlag: true,
        note: 'Poverty / powerful-perpetrator injustice alert — escalated for independent pro bono legal aid oversight.',
      });
      return [
        'END INDEPENDENT PROTECTION LOGGED:',
        `Ref: ${created.reference}`,
        'Poverty does not remove your right to justice. Flagged for independent cross-territory oversight & free pro bono lawyer matching.',
      ].join('\n');
    }

    // 6. Connect to Verified Lawyer & Human Rights Organisation in Caller's Same Area
    if (choice === '6') {
      if (parts.length === 1) {
        return [
          'CON Select Your Area for Local Lawyer & Human Rights:',
          '1. Katsina State',
          '2. Lagos State',
          '3. Abuja (FCT)',
          '4. Other State in Nigeria',
        ].join('\n');
      }
      const areaMap: Record<string, string> = {
        '1': 'Katsina',
        '2': 'Lagos',
        '3': 'Abuja',
        '4': '',
      };
      const area = areaMap[parts[1]] ?? '';
      const country =
        (await this.prisma.country.findUnique({ where: { isoCode: 'NG' } })) ||
        (await this.prisma.country.findFirst());
      if (!country) return 'END Service temporarily unavailable.';

      const { callerIdCode } = await this.ensurePhoneUser(phone, country.id, 'en');
      const lawyer =
        (area
          ? await this.prisma.lawyer.findFirst({
              where: {
                countryId: country.id,
                verificationStatus: 'VERIFIED',
                referralRestricted: false,
                division: { displayName: { contains: area, mode: 'insensitive' } },
              },
              include: { division: true },
            })
          : null) ||
        (await this.prisma.lawyer.findFirst({
          where: { countryId: country.id, verificationStatus: 'VERIFIED', referralRestricted: false },
          include: { division: true },
        }));

      const org = await this.prisma.referralOrganisation.findFirst({
        where: {
          countryId: country.id,
          verificationStatus: 'VERIFIED',
          serviceCategory: { in: ['HUMAN_RIGHTS', 'LEGAL_AID', 'CHILD_PROTECTION'] },
        },
      });

      const created = await this.createSurvivorUrgentRecord({
        phoneNumber: phone,
        category: 'CALLBACK_REQUEST',
        language: 'en',
        note: `USSD Option 6 local lawyer & human-rights connection request in area=${area || 'Nigeria'}.`,
      });

      return [
        'END LOCAL LAWYER & HUMAN RIGHTS MATCHED:',
        `Caller ID: ${callerIdCode}`,
        `Case Ref: ${created.reference}`,
        `Lawyer: ${lawyer ? `${lawyer.fullLegalName} (${lawyer.division?.displayName || 'Nigeria'})` : 'Pending match'}`,
        `Org: ${org ? org.name : 'Verified Legal Aid Desk'}`,
        'An officer will connect you safely by phone.',
      ].join('\n');
    }

    return 'END Invalid option. Dial again to reach JusticeLine Africa.';
  }

  /**
   * Two-Way SMS Helpline Webhook (Africa's Talking, 9bits, Termii, Infobip, Twilio)
   */
  async handleSmsWebhook(body: { from?: string; text?: string }) {
    const phone = body.from || 'unknown';
    const text = (body.text || '').trim();
    const lower = text.toLowerCase();

    const isChildOrRape =
      lower.includes('child') || lower.includes('rape') || lower.includes('abuse') || lower.includes('girl') || lower.includes('boy');
    const isGbvOrMental =
      lower.includes('woman') || lower.includes('mad') || lower.includes('mental') || lower.includes('gbv') || lower.includes('beaten');

    const created = await this.createSurvivorUrgentRecord({
      phoneNumber: phone,
      category: isChildOrRape
        ? 'CHILD_SEXUAL_VIOLENCE'
        : isGbvOrMental
          ? 'VULNERABLE_ADULT_GBV'
          : 'CALLBACK_REQUEST',
      language: lower.includes('hausa') ? 'ha' : 'en',
      powerImbalanceFlag: lower.includes('rich') || lower.includes('powerful') || isChildOrRape || isGbvOrMental,
      note: text || 'SMS HELP request',
    });

    return {
      status: 'RECEIVED',
      reference: created.reference,
      callerIdCode: created.callerIdCode,
      replySms: `JusticeLine Africa: Your private request is logged (Ref ${created.reference}). If in immediate danger, dial 112. A human officer will contact you safely — free legal aid is available regardless of income.`,
    };
  }
}
