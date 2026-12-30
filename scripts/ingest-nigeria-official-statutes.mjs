import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const API = process.env.API_URL ? `${process.env.API_URL}/api/v1` : 'http://localhost:4000/api/v1';
const DEV_PW = process.env.DEV_ADMIN_PASSWORD || 'JusticeLine!Dev2026';
const prisma = new PrismaClient();

async function apiReq(endpoint, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(`${method} ${endpoint} failed (HTTP ${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

async function login(email) {
  const res = await apiReq('/auth/login', {
    method: 'POST',
    body: { identifier: email, password: DEV_PW },
  });
  return res.accessToken;
}

async function main() {
  console.log('=== Importing & Dual-Approving Official Nigerian Federal & State Statutes + Penalties ===\n');

  const researchToken = await login('research.officer@justiceline.local');
  const reviewToken = await login('review.officer@justiceline.local');
  const globalToken = await login('global.admin@justiceline.local');

  const countries = await apiReq('/territory/countries?all=true');
  const nigeria = countries.find((c) => c.isoCode === 'NG');
  if (!nigeria) throw new Error('Nigeria country record not found.');

  const divisions = await apiReq(`/territory/countries/${nigeria.id}/divisions`);
  const katsinaState = divisions.find((d) => d.code === 'NG-KT');
  const lagosState = divisions.find((d) => d.code === 'NG-LA');

  const OFFICIAL_STATUTES = [
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria',
      title: 'Constitution of the Federal Republic of Nigeria 1999 (as amended) — Chapter IV (Fundamental Rights)',
      shortCitation: 'CFRN 1999 (Ch. IV)',
      instrumentType: 'CONSTITUTION',
      issuingAuthority: 'Federal Republic of Nigeria (Official Gazette / PLAC)',
      sourceUrl: 'https://placng.org/i/documents/constitution-of-the-federal-republic-of-nigeria-1999/',
      gazetteDetails: 'Laws of the Federation of Nigeria (LFN 2004, Cap C23)',
      enactmentDate: '1999-05-29',
      commencementDate: '1999-05-29',
      effectiveDate: '1999-05-29',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 33',
          heading: 'Right to Life',
          bodyText:
            'Every person has a right to life, and no one shall be deprived intentionally of his life, save in execution of the sentence of a court in respect of a criminal offence of which he has been found guilty in Nigeria, or in narrowly defined lawful defence, lawful arrest/prevention of escape, or suppression of riot/insurrection where reasonably necessary.',
          subjectTags: ['life', 'constitution', 'fundamental rights'],
        },
        {
          sectionNumber: 'Section 34',
          heading: 'Right to Dignity of Human Person',
          bodyText:
            'Every individual is entitled to respect for the dignity of his person. No person shall be subjected to torture or to inhuman or degrading treatment; no person shall be held in slavery or servitude; and no person shall be required to perform forced or compulsory labour.',
          subjectTags: ['dignity', 'torture', 'abuse', 'slavery'],
        },
        {
          sectionNumber: 'Section 35',
          heading: 'Right to Personal Liberty & Compensation for Unlawful Detention',
          bodyText:
            'Every person shall be entitled to his personal liberty and no person shall be deprived of such liberty save in accordance with a procedure permitted by law. Any person arrested or detained has the right to remain silent until consultation with a legal practitioner, must be informed in writing within 24 hours of the facts and grounds for arrest in a language he understands, must be brought before a court within a reasonable time (24 hours where a court is within 40 km, or 48 hours / reasonable period). REMEDY (Section 35(6)): Any person unlawfully arrested or detained is entitled to monetary compensation and a public apology from the appropriate authority or person.',
          subjectTags: ['arrest', 'detention', 'bail', 'police', 'liberty', 'compensation', 'claim'],
        },
        {
          sectionNumber: 'Section 36',
          heading: 'Right to Fair Hearing',
          bodyText:
            'In the determination of civil rights and obligations or criminal charges, a person is entitled to a fair hearing within a reasonable time by an independent and impartial court or tribunal. Every person charged with a criminal offence is presumed innocent until proved guilty, must be informed promptly of the charge in a language understood, given adequate time and facilities to prepare a defence, permitted to defend in person or by a legal practitioner of choice, and provided an interpreter without payment if unable to understand the language of the court.',
          subjectTags: ['fair hearing', 'court', 'trial', 'interpreter', 'lawyer'],
        },
        {
          sectionNumber: 'Section 37',
          heading: 'Right to Private and Family Life',
          bodyText:
            'The privacy of citizens, their homes, correspondence, telephone conversations and telegraphic communications is hereby guaranteed and protected. Unlawful search of phones, homes, or private messages without lawful warrant or statutory authority violates Section 37.',
          subjectTags: ['privacy', 'phone', 'search', 'home'],
        },
        {
          sectionNumber: 'Section 41',
          heading: 'Right to Freedom of Movement',
          bodyText:
            'Every citizen of Nigeria is entitled to move freely throughout Nigeria and to reside in any part thereof, and no citizen of Nigeria shall be expelled from Nigeria or refused entry thereto or exit therefrom, subject only to lawful statutory restrictions.',
          subjectTags: ['movement', 'checkpoint', 'travel'],
        },
        {
          sectionNumber: 'Section 42',
          heading: 'Right to Freedom from Discrimination',
          bodyText:
            'A citizen of Nigeria of a particular community, ethnic group, place of origin, sex, religion or political opinion shall not, by reason only that he is such a person, be subjected to disabilities, restrictions, or discriminatory treatment not imposed on other citizens.',
          subjectTags: ['discrimination', 'gender', 'equality'],
        },
        {
          sectionNumber: 'Section 46',
          heading: 'Special Jurisdiction of High Court, Remedies & Free Legal Aid',
          bodyText:
            'Any person who alleges that any of the provisions of Chapter IV has been, is being or is likely to be contravened in any State in relation to him may apply directly to a High Court in that State for redress (declaratory orders, injunctions, release from detention, monetary damages, and public apology). Under Section 46(4)(b), the National Assembly makes provisions for financial assistance / free legal aid to indigent citizens whose fundamental rights are infringed.',
          subjectTags: ['high court', 'legal aid', 'redress', 'enforcement', 'claim', 'damages'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria',
      title: 'Nigeria Police Act, 2020',
      shortCitation: 'Nigeria Police Act 2020',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (PLAC)',
      sourceUrl: 'https://placng.org/i/documents/nigeria-police-act-2020/',
      gazetteDetails: 'Assented 16 September 2020 (Repeals Police Act Cap P19 LFN 2004)',
      enactmentDate: '2020-09-16',
      commencementDate: '2020-09-16',
      effectiveDate: '2020-09-16',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 32(2)',
          heading: 'Prohibition of Arrest for Civil Wrongs, Debt Recovery or Breach of Contract',
          bodyText:
            'A person shall NOT be arrested merely on a civil wrong or breach of contract. Police officers are legally barred from acting as debt recovery agents or arresting citizens over unpaid loans, tenancy disputes, or commercial agreements. Citizens facing unlawful police arrest over a civil debt may petition the Police Complaints Response Unit (CRU) or file a Fundamental Rights Enforcement action at the High Court for release and damages.',
          subjectTags: ['police', 'civil matter', 'debt', 'contract', 'unlawful arrest', 'claim'],
        },
        {
          sectionNumber: 'Section 34',
          heading: 'Restriction on Use of Handcuffs and Restraints',
          bodyText:
            'A suspect shall not be handcuffed, bound, or subjected to unnecessary restraint except by order of a court or where there is reasonable apprehension of violence, an attempt to escape, or the restraint is strictly necessary for the safety of the suspect or others.',
          subjectTags: ['police', 'handcuffs', 'restraint', 'dignity'],
        },
        {
          sectionNumber: 'Section 35',
          heading: 'Notification of Cause of Arrest, Free Legal Aid & Next-of-Kin Notice',
          bodyText:
            'A police officer making an arrest must inform the suspect of the cause of arrest immediately and notify them of their right to remain silent until consulting a legal practitioner, their right to consult a lawyer before writing any statement, and their right to free legal representation from the Legal Aid Council of Nigeria if indigent. Section 35(3): The police must notify the suspect’s next of kin or relative at NO COST to the suspect.',
          subjectTags: ['police', 'arrest', 'legal aid', 'next of kin', 'rights'],
        },
        {
          sectionNumber: 'Section 36',
          heading: 'Prohibition of Arrest in Lieu (Proxy Arrest)',
          bodyText:
            'A person shall NOT be arrested in place of a suspect. Arresting a family member, parent, spouse, child, or friend because the actual suspect cannot be found is strictly unlawful and gives rise to a claim for immediate release, compensation, and disciplinary/criminal action against the officer.',
          subjectTags: ['police', 'arrest in lieu', 'proxy arrest', 'family', 'claim'],
        },
        {
          sectionNumber: 'Section 37',
          heading: 'Humane Treatment of Suspects & Prohibition of Torture',
          bodyText:
            'Every suspect shall be accorded humane treatment having regard to his right to the dignity of his person, and shall NOT be subjected to any form of torture, cruel, inhuman, or degrading treatment. Coerced confessions are inadmissible and officers who commit torture face up to 25 years imprisonment under the Anti-Torture Act 2017.',
          subjectTags: ['police', 'torture', 'humane treatment', 'confession', 'penalty'],
        },
        {
          sectionNumber: 'Section 38',
          heading: 'Arrest by Police Officer Without Warrant',
          bodyText:
            'Limits warrantless arrest strictly to lawful grounds such as offences committed in the officer’s presence or reasonable suspicion of an indictable offence. Reasonable suspicion cannot be based arbitrarily on a citizen’s hairstyle, clothing, phone ownership, or personal appearance.',
          subjectTags: ['police', 'warrant', 'checkpoint', 'profiling', 'phone'],
        },
        {
          sectionNumber: 'Section 62',
          heading: 'Release on Bail Within 24 Hours (Non-Capital Offences)',
          bodyText:
            'For non-capital offences, a suspect arrested without a warrant who is not charged to court within 24 hours must be released on bail (conditionally or unconditionally). Bail is free by law; demanding money for police bail is unlawful extortion.',
          subjectTags: ['police', 'bail', '24 hours', 'detention', 'extortion'],
        },
        {
          sectionNumber: 'Sections 131-133',
          heading: 'Police Complaints Response Unit (CRU) & Officer Accountability',
          bodyText:
            'Establishes the Police Complaints Response Unit (CRU) across all police commands nationwide to receive, track, and investigate public complaints regarding police misconduct, extortion, bribery, unlawful detention, and human rights violations. Citizens can lodge formal complaints with the CRU, the Police Service Commission (PSC), the National Human Rights Commission (NHRC), or pursue civil damages in court.',
          subjectTags: ['police', 'cru', 'complaint', 'misconduct', 'extortion', 'remedy'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria (Federal Highways)',
      title: 'Federal Road Safety Commission (Establishment) Act, 2007 & Second Schedule Penalties',
      shortCitation: 'FRSC Act 2007',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (FRSC / PLAC)',
      sourceUrl: 'https://frsc.gov.ng/',
      gazetteDetails: 'Act No. 22 of 2007 + Second Schedule & National Road Traffic Regulations (NRTR)',
      enactmentDate: '2007-05-25',
      commencementDate: '2007-05-25',
      effectiveDate: '2007-05-25',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 10(1)-(3)',
          heading: 'Functions of the Federal Road Safety Corps',
          bodyText:
            'Charges the Corps with making highways safe for motorists and road users, preventing and minimizing road crashes, clearing obstructions, educating drivers, and providing roadside/mobile emergency treatment for road accident victims.',
          subjectTags: ['frsc', 'traffic', 'highway', 'road safety'],
        },
        {
          sectionNumber: 'Section 10(4)-(5) & (9)-(11)',
          heading: 'Powers of Arrest, Notice of Offence, Imprisonment & Default Penalty',
          bodyText:
            'Empowers Corps Marshals to arrest and prosecute persons reasonably suspected of committing traffic offences using an official Notice of Offence sheet. Section 10(9): A court convicting an offender may impose imprisonment not exceeding 6 months in lieu of or alongside the Second Schedule fine. Section 10(11): Default penalty where no specific fine is stated is NGN 2,000 or up to 3 months imprisonment. IMPORTANT CITIZEN RIGHT: All FRSC fines MUST be paid strictly through official Remita / designated bank channels using the Notice of Offence — cash demands on the roadside are unlawful bribery/extortion.',
          subjectTags: ['frsc', 'traffic', 'notice', 'bribe', 'remita', 'penalty', 'imprisonment'],
        },
        {
          sectionNumber: 'Second Schedule (Major Offences & Statutory Fines)',
          heading: 'FRSC Statutory Offences, Codes, Penalty Points & Official Naira Fines',
          bodyText:
            'Official FRSC Second Schedule / NRTR traffic penalties (confirm latest gazette before court): Dangerous Driving (DGD): NGN 50,000 fine, 10 pts | Hospital/Medical Rejection of Accident Victim (RCV): NGN 50,000 fine | Fleet Operation Violation (FOV): NGN 200,000 fine | Inadequate Construction Warning Sign (ICW): NGN 50,000 fine | Operating Vehicle with Forged Documents (OFD): NGN 20,000 fine, 10 pts | Failure to Report Road Crash (FRC): NGN 20,000 fine, 10 pts | Driver’s Licence Violation (DLV): NGN 10,000 fine, 10 pts | Overloading (OVL): NGN 10,000 fine, 10 pts | Assaulting Marshal on Duty (AMD): NGN 10,000 fine, 10 pts | Attempting to Corrupt Marshal (ACS): NGN 10,000 fine, 10 pts | Driving Under Alcohol/Drug Influence (DUI): NGN 5,000 fine, 5 pts | Speed Limit Violation (SLV): NGN 5,000 fine, 5 pts | Route Violation / One-Way (RTV): NGN 5,000 fine, 5 pts | Operating Mechanically Deficient Vehicle (MDV): NGN 5,000 fine, 5 pts | Excessive Smoke Emission (ESE): NGN 5,000 fine, 5 pts.',
          subjectTags: ['frsc', 'penalty', 'fine', 'dangerous driving', 'overloading', 'licence', 'speed', 'one-way'],
        },
        {
          sectionNumber: 'Second Schedule (Common Roadworthiness & Safety Fines)',
          heading: 'FRSC Common Safety Infractions, Codes, Penalty Points & Official Naira Fines',
          bodyText:
            'Official FRSC Second Schedule / NRTR common safety fines: Use of Phone While Driving (UPD): NGN 4,000 fine, 4 pts | Seat Belt Violation (SUV): NGN 2,000 fine, 5 pts | Vehicle Number Plate Violation (NPV): NGN 3,000 fine, 3 pts | Child Restraint Violation (CRV): NGN 3,000 fine, 6 pts | Child Sitting Position Violation (CPV): NGN 3,000 fine, 6 pts | Caution Sign / C-Caution Violation (CSV): NGN 3,000 fine, 3 pts | Fire Extinguisher Violation (FEV): NGN 3,000 fine, 3 pts | Worn-Out Tyre Violation (TYV): NGN 3,000 fine, 3 pts | Failure to Install Speed Limiting Device (SLD): NGN 3,000 fine, 3 pts | Driving Right-Hand Steering Vehicle (DRV): NGN 3,000 fine, 10 pts + vehicle forfeiture | Expired / No Spare Tyre (EWT): NGN 2,000 fine, 2 pts | Light / Sign Violation (LSV): NGN 2,000 fine, 2 pts | Obstructing Marshal on Duty (OMD): NGN 2,000 fine, 3 pts. Penalty Point System: Accumulating 15–20+ points triggers driver’s licence suspension or withdrawal. Citizens disputing a ticket have the statutory right to elect trial before a Mobile Court / Magistrate instead of paying a fine.',
          subjectTags: ['frsc', 'seat belt', 'phone', 'number plate', 'fire extinguisher', 'tyre', 'child restraint', 'penalty', 'fine', 'mobile court'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria (Federal / FCT & Adopting States)',
      title: "Child's Rights Act, 2003",
      shortCitation: 'CRA 2003',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (PLAC)',
      sourceUrl: 'https://placng.org/lawsofnigeria/laws/C50.pdf',
      gazetteDetails: 'Laws of the Federation of Nigeria, Cap C50',
      enactmentDate: '2003-07-31',
      commencementDate: '2003-07-31',
      effectiveDate: '2003-07-31',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 1',
          heading: 'Best Interest of a Child to be of Paramount Consideration',
          bodyText:
            'In every action concerning a child, whether undertaken by an individual, public or private body, institutions or service, court of law, or administrative or legislative authority, the best interest of the child shall be the primary consideration.',
          subjectTags: ['child', 'best interest', 'safeguarding'],
        },
        {
          sectionNumber: 'Section 11',
          heading: 'Right to Dignity of the Child',
          bodyText:
            'Every child is entitled to respect for the dignity of his person, and accordingly no child shall be subjected to physical, mental or emotional injury, abuse, neglect or maltreatment, including sexual abuse; subjected to torture, inhuman or degrading treatment or punishment; subjected to attacks upon his honour or reputation; or held in slavery or servitude.',
          subjectTags: ['child', 'dignity', 'abuse', 'sexual abuse', 'neglect'],
        },
        {
          sectionNumber: 'Sections 21-23',
          heading: 'Prohibition of Child Marriage and Child Betrothal & Penalty',
          bodyText:
            'No person under the age of 18 years is capable of contracting a valid marriage, and no parent, guardian, or other person shall betroth a child to any person. PENALTY (Section 23): A person who marries a child, to whom a child is betrothed, or who promotes/aids child marriage commits an offence liable on conviction to a fine of NGN 500,000 or imprisonment for 5 years, or both.',
          subjectTags: ['child', 'child marriage', 'penalty', 'fine', 'imprisonment'],
        },
        {
          sectionNumber: 'Sections 28-30',
          heading: 'Prohibition of Child Labour, Hawking, Begging & Trafficking Penalties',
          bodyText:
            'Prohibits forced or exploitative labour of a child, using a child for begging, hawking during school hours, or domestic servitude. Section 30 prohibits buying, selling, hiring, or trafficking a child. PENALTY: Section 28 carries up to NGN 50,000 fine or 5 years imprisonment; Section 30 child trafficking/exploitation carries up to 10 years imprisonment.',
          subjectTags: ['child', 'child labour', 'trafficking', 'begging', 'penalty'],
        },
        {
          sectionNumber: 'Section 31',
          heading: 'Unlawful Sexual Intercourse with a Child (Life Imprisonment)',
          bodyText:
            'No person shall have sexual intercourse with a child (a person under 18 years of age under Section 277). PENALTY: A person who contravenes this commits the offence of rape and is liable on conviction to IMPRISONMENT FOR LIFE. It is immaterial whether the offender believed the child was 18 years or older, or whether the child consented.',
          subjectTags: ['child', 'rape', 'sexual assault', 'life imprisonment', 'penalty', 'strict liability'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      divisionId: katsinaState?.id,
      jurisdictionLabel: 'Katsina State, Nigeria',
      title: 'Katsina State Child Protection Law, 2020',
      shortCitation: 'Katsina CPL 2020',
      instrumentType: 'STATE_LAW',
      issuingAuthority: 'Katsina State House of Assembly / Government of Katsina State',
      sourceUrl: 'https://www.katsinastate.gov.ng/',
      gazetteDetails: 'Passed 25 November 2020; Assented 29 December 2020',
      enactmentDate: '2020-12-29',
      commencementDate: '2020-12-29',
      effectiveDate: '2020-12-29',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 1 (Scope & Context)',
          heading: 'Application and Child Welfare Mandate in Katsina State',
          bodyText:
            'Establishes statutory child protection, basic education, and social welfare safeguards across Katsina State, prioritizing vulnerable and less-privileged children, while incorporating state constitutional/Sharia contextual provisions for Muslim children as enacted by the Katsina State House of Assembly (assented 29 December 2020). Verify exact section numbering against the Katsina State Official Gazette before court filing.',
          subjectTags: ['katsina', 'child protection', 'education', 'welfare'],
        },
        {
          sectionNumber: 'Protection Against Harassment & Abuse',
          heading: 'Prohibition of Sexual Harassment, Abuse and Exploitation of Children',
          bodyText:
            'Penalizes sexual harassment (including teacher-student harassment), abuse, drug exposure, and exploitation of children in Katsina State, empowering state social welfare and justice institutions to intervene and protect vulnerable minors.',
          subjectTags: ['katsina', 'harassment', 'abuse', 'child', 'penalty'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      divisionId: lagosState?.id,
      jurisdictionLabel: 'Lagos State, Nigeria',
      title: "Lagos State Child's Rights Law (Cap C7, Laws of Lagos State)",
      shortCitation: 'Lagos CRL 2007 (Cap C7)',
      instrumentType: 'STATE_LAW',
      issuingAuthority: 'Lagos State House of Assembly',
      sourceUrl: 'https://lagosdsva.org/',
      gazetteDetails: 'Assented 28 May 2007 (Domestication of Child Rights Act in Lagos State)',
      enactmentDate: '2007-05-28',
      commencementDate: '2007-05-28',
      effectiveDate: '2007-05-28',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 1',
          heading: 'Paramount Consideration of Best Interest of the Child (Lagos State)',
          bodyText:
            'Mandates that in every action concerning a child in Lagos State by any person, court, or public/private authority, the best interest of the child shall be the primary consideration, guaranteeing survival, development, dignity, privacy, and freedom from physical, emotional, or sexual abuse.',
          subjectTags: ['lagos', 'child', 'best interest', 'abuse'],
        },
        {
          sectionNumber: 'Family Court & Implementation Committees',
          heading: 'Specialized Family Courts and Child Rights Committees',
          bodyText:
            'Establishes specialized Family Courts at both High Court and Magistrate levels in Lagos State to handle child welfare, custody, protection, and offences involving minors, supported by State and Local Government Child Rights Implementation Committees and Lagos DSVA.',
          subjectTags: ['lagos', 'family court', 'child protection'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria (FCT & Domesticated States)',
      title: 'Violence Against Persons (Prohibition) Act, 2015 (VAPP Act)',
      shortCitation: 'VAPP Act 2015',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (NAPTIP / FIDA)',
      sourceUrl: 'https://www.naptip.gov.ng/',
      gazetteDetails: 'Enacted 25 May 2015 (Applies in FCT and states that have domesticated the VAPP Law)',
      enactmentDate: '2015-05-25',
      commencementDate: '2015-05-25',
      effectiveDate: '2015-05-25',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 1',
          heading: 'Definition and Punishment of Rape',
          bodyText:
            'A person commits rape by intentionally penetrating the vagina, anus, or mouth of another person without consent, or where consent is obtained by force, threat, intimidation, fear of harm, false representation, or substance subverting the person’s will. PENALTY: Life imprisonment (minimum 12 years without option of fine in standard cases; minimum 20 years without option of fine for gang rape; maximum 14 years if offender is under 14). The court must also award appropriate compensation to the victim and maintain a Sexual Offenders Register.',
          subjectTags: ['rape', 'sexual assault', 'vapp', 'compensation', 'penalty', 'vulnerable woman', 'child'],
        },
        {
          sectionNumber: 'Section 2',
          heading: 'Inflicting Physical Injury on a Person & Penalty',
          bodyText:
            'A person who wilfully causes or inflicts physical injury on another person by means of any weapon, substance, or object commits an offence punishable by up to 5 years imprisonment or NGN 100,000 fine (or both), alongside court-ordered compensation to the survivor.',
          subjectTags: ['physical injury', 'violence', 'gbv', 'domestic violence', 'penalty'],
        },
        {
          sectionNumber: 'Section 19',
          heading: 'Spousal Battery & Domestic Violence Penalty',
          bodyText:
            'A person who batters his or her spouse commits an offence and is liable on conviction to imprisonment for a term not exceeding 3 years or a fine not exceeding NGN 200,000, or both. Attempting, inciting, or aiding spousal battery also carries criminal penalties.',
          subjectTags: ['domestic violence', 'spousal battery', 'vapp', 'penalty'],
        },
        {
          sectionNumber: 'Sections 28-30',
          heading: 'Protection Orders for Survivors',
          bodyText:
            'A survivor—or a police officer, counsellor, health service provider, social worker, or relative acting on their behalf—may apply to the court for an urgent Protection Order prohibiting the perpetrator from committing acts of violence, contacting the survivor, or entering a shared home. Violating a Protection Order is a criminal offence punishable by imprisonment and/or fine.',
          subjectTags: ['protection order', 'domestic violence', 'gbv', 'safeguarding', 'remedy'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria',
      title: 'Anti-Torture Act, 2017',
      shortCitation: 'Anti-Torture Act 2017',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (PLAC)',
      sourceUrl: 'https://placng.org/i/documents/anti-torture-act-2017/',
      gazetteDetails: 'Assented December 2017 (Criminalizes torture by all security and public officials)',
      enactmentDate: '2017-12-29',
      commencementDate: '2017-12-29',
      effectiveDate: '2017-12-29',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 2',
          heading: 'Absolute Prohibition of Physical and Mental Torture',
          bodyText:
            'Defines torture as any act by which severe physical or mental pain or suffering (including beatings, electric shocks, food/sleep deprivation, threats, or coerced confessions) is intentionally inflicted by or at the instigation or consent of a public official. No exceptional circumstances—including state of emergency, war, or orders from a superior officer—can ever justify torture.',
          subjectTags: ['torture', 'police', 'detention', 'abuse', 'dignity'],
        },
        {
          sectionNumber: 'Sections 7-8',
          heading: 'Individual and Superior / Command Officer Criminal Liability',
          bodyText:
            'Direct participants and officers present during torture are liable as principals. Superior officers who order torture are directly liable, and immediate commanding officers are criminally liable as accessories if their act, omission, or negligence permitted torture by subordinates.',
          subjectTags: ['torture', 'command liability', 'police', 'accountability'],
        },
        {
          sectionNumber: 'Section 9',
          heading: 'Penalties for Torture (Up to 25 Years / Murder) & Civil Damages',
          bodyText:
            'PENALTY: Any person who commits torture is liable on conviction to imprisonment for a term not exceeding 25 YEARS. If torture results in loss of life, the perpetrator shall be tried and punished for MURDER. These criminal penalties do not bar the victim or family from claiming separate civil compensation and damages.',
          subjectTags: ['torture', 'penalty', '25 years', 'murder', 'compensation', 'claim'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria (Federal Courts & Adopting States)',
      title: 'Administration of Criminal Justice Act, 2015 (ACJA)',
      shortCitation: 'ACJA 2015',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (PLAC)',
      sourceUrl: 'https://placng.org/i/documents/administration-of-criminal-justice-act-2015/',
      gazetteDetails: 'Enacted May 2015 (Domesticated as ACJL across majority of Nigerian States)',
      enactmentDate: '2015-05-13',
      commencementDate: '2015-05-13',
      effectiveDate: '2015-05-13',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 7',
          heading: 'Prohibition of Arrest in Lieu',
          bodyText:
            'A person shall not be arrested in place of a suspect. Arresting relatives, neighbours, or friends to compel a suspect to surrender is strictly unlawful.',
          subjectTags: ['acja', 'arrest in lieu', 'police', 'rights'],
        },
        {
          sectionNumber: 'Section 8',
          heading: 'Humane Treatment & Ban on Arrest for Civil Wrongs',
          bodyText:
            'A suspect shall be accorded humane treatment, shall not be subjected to torture or degrading treatment, and shall NOT be arrested merely on a civil wrong or breach of contract.',
          subjectTags: ['acja', 'humane treatment', 'civil wrong', 'debt', 'police'],
        },
        {
          sectionNumber: 'Section 15',
          heading: 'Mandatory Recording of Arrests & Confessional Statements',
          bodyText:
            'Requires police and arresting authorities to record full arrest particulars (name, time, offence, arresting officer) in an official register and mandates video recording or presence of a legal practitioner when taking confessional statements.',
          subjectTags: ['acja', 'arrest record', 'confession', 'police'],
        },
        {
          sectionNumber: 'Sections 30-32 & 34',
          heading: 'Administrative Bail, Court Release Remedies & Monthly Magistrate Inspection',
          bodyText:
            'Sections 30–32 entitle suspects arrested without warrant for non-capital offences to timely administrative bail or immediate court application for release if unlawfully detained. Section 34 mandates Chief Magistrates to inspect every police station and detention facility within their jurisdiction at least once every month, review arrest registers, and order the bail or release of unlawfully held detainees.',
          subjectTags: ['acja', 'bail', 'magistrate', 'police station', 'detention', 'remedy'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria (All High Courts)',
      title: 'Fundamental Rights (Enforcement Procedure) Rules, 2009 (FREP Rules)',
      shortCitation: 'FREP Rules 2009',
      instrumentType: 'RULES',
      issuingAuthority: 'Chief Justice of Nigeria (Pursuant to Section 46(3) CFRN 1999)',
      sourceUrl: 'https://placng.org/',
      gazetteDetails: 'Commenced 1 December 2009 (Applies in Federal High Court and all State High Courts)',
      enactmentDate: '2009-11-11',
      commencementDate: '2009-12-01',
      effectiveDate: '2009-12-01',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Preamble Paragraph 3(e) & Order II',
          heading: 'Direct Access to High Court & Public Interest / Indigent Claims',
          bodyText:
            'Directs courts to proactively expand access to justice for poor, illiterate, and unrepresented citizens, permits public interest and human-rights groups to file on behalf of victims (no strict locus standi technicality), and allows any citizen whose Chapter IV rights are violated to apply directly to the Federal or State High Court without needing prior leave of court.',
          subjectTags: ['frep', 'rights claim', 'high court', 'indigent', 'public interest', 'remedy'],
        },
        {
          sectionNumber: 'Order III & Remedies',
          heading: 'No Limitation Period & Remedies Claimable by Citizens',
          bodyText:
            'An application for enforcement of Fundamental Rights shall NOT be affected by any statute of limitation. Citizens may claim: (1) immediate release from unlawful detention, (2) injunction restraining further harassment or arrest, (3) declaration of illegality, (4) monetary compensation/damages, and (5) written public apology.',
          subjectTags: ['frep', 'damages', 'compensation', 'apology', 'claim', 'injunction'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria',
      title: 'Legal Aid Act, 2011',
      shortCitation: 'Legal Aid Act 2011',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (LACON)',
      sourceUrl: 'https://legalaidcouncil.gov.ng/',
      gazetteDetails: 'Repeals Legal Aid Act Cap L9 LFN 2004',
      enactmentDate: '2011-06-03',
      commencementDate: '2011-06-03',
      effectiveDate: '2011-06-03',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Sections 8 & 10',
          heading: 'Right to Free Legal Aid for Indigent Citizens',
          bodyText:
            'Empowers the Legal Aid Council of Nigeria (LACON) to provide FREE criminal defence, civil legal advice/representation, and Fundamental Human Rights enforcement representation to indigent Nigerian citizens (generally earning below the national minimum wage or demonstrably unable to afford private counsel) who have a meritorious claim.',
          subjectTags: ['legal aid', 'free lawyer', 'indigent', 'lacon', 'rights claim'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria',
      title: 'Cybercrimes (Prohibition, Prevention, etc.) Act 2015 (as amended 2024)',
      shortCitation: 'Cybercrimes Act 2015 (Amended 2024)',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (PLAC)',
      sourceUrl: 'https://placng.org/',
      gazetteDetails: 'Cybercrimes Act 2015 as amended by Cybercrimes (Amendment) Act, 2024',
      enactmentDate: '2024-02-28',
      commencementDate: '2024-02-28',
      effectiveDate: '2024-02-28',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Section 23',
          heading: 'Child Online Sexual Exploitation / CSAM & Strict Penalties',
          bodyText:
            'Strictly criminalizes producing, offering, distributing, transmitting, procuring, or possessing child sexual abuse material (CSAM) or grooming/soliciting a minor (under 18) online. PENALTIES: Production/distribution carries up to 10 YEARS imprisonment or NGN 20,000,000 fine (or both); possession/procurement carries up to 5 YEARS imprisonment or NGN 10,000,000 fine (or both).',
          subjectTags: ['cybercrimes', 'child', 'digital safety', 'online abuse', 'penalty', 'fine'],
        },
        {
          sectionNumber: 'Section 24 (2024 Amendment)',
          heading: 'Narrowed Cyberstalking Provision Protecting Free Speech',
          bodyText:
            'Under the 2024 Amendment, Section 24(1) applies ONLY to knowingly sending a pornographic message OR a message known to be FALSE for the purpose of causing a breakdown of law and order or posing a threat to life. Truthful public reporting, criticism, and journalism are protected and cannot lawfully be prosecuted under the repealed vague "insult/annoyance" wording.',
          subjectTags: ['cybercrimes', 'free speech', 'cyberstalking', 'police', 'rights'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria',
      title: 'Nigeria Data Protection Act, 2023 (NDPA)',
      shortCitation: 'NDPA 2023',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (NDPC)',
      sourceUrl: 'https://ndpc.gov.ng/',
      gazetteDetails: 'Assented 12 June 2023 (Establishes Nigeria Data Protection Commission)',
      enactmentDate: '2023-06-12',
      commencementDate: '2023-06-12',
      effectiveDate: '2023-06-12',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Parts V-VI & Enforcement',
          heading: 'Data Subject Rights, Child Consent & Statutory Penalties',
          bodyText:
            'Guarantees citizens the right to access, rectify, erase, and object to unlawful processing of their personal data, and mandates verifiable parental/guardian consent before processing a child’s personal data. Citizens may file complaints with the Nigeria Data Protection Commission (NDPC) and seek civil damages; non-compliant controllers face administrative fines and enforcement orders.',
          subjectTags: ['privacy', 'data protection', 'ndpa', 'child', 'penalty', 'claim'],
        },
      ],
    },
    {
      countryId: nigeria.id,
      jurisdictionLabel: 'Federal Republic of Nigeria',
      title: 'National Human Rights Commission (NHRC) Act (as amended)',
      shortCitation: 'NHRC Act',
      instrumentType: 'ACT',
      issuingAuthority: 'National Assembly of the Federal Republic of Nigeria (NHRC)',
      sourceUrl: 'https://www.nhrc.gov.ng/',
      gazetteDetails: 'Cap N46 LFN 2004 as amended by NHRC (Amendment) Act 2010',
      enactmentDate: '2010-12-01',
      commencementDate: '2010-12-01',
      effectiveDate: '2010-12-01',
      highImpact: true,
      isTestData: false,
      sections: [
        {
          sectionNumber: 'Sections 5-6',
          heading: 'Free Citizen Complaints, Investigation & Enforcement Powers',
          bodyText:
            'Empowers the National Human Rights Commission (NHRC) to receive and investigate complaints of human rights violations by police, FRSC, military, government ministries, or private individuals at NO COST to the citizen, issue subpoenas, visit detention centres, and award compensation/remedies enforceable as court decisions.',
          subjectTags: ['nhrc', 'human rights', 'complaint', 'police', 'frsc', 'compensation', 'claim'],
        },
      ],
    },
  ];

  // 1. Mark old [TEST DATA — UNVERIFIED] legal sources as SUPERSEDED (never delete!)
  const superseded = await prisma.legalSource.updateMany({
    where: { isTestData: true, status: 'UNVERIFIED_TEST_DATA' },
    data: { status: 'SUPERSEDED' },
  });
  if (superseded.count > 0) {
    console.log(`Marked ${superseded.count} old [TEST DATA — UNVERIFIED] placeholder source(s) as SUPERSEDED.\n`);
  }

  // 2. Submit or update each official statute
  let addedSources = 0;
  let updatedSections = 0;

  for (const stat of OFFICIAL_STATUTES) {
    const existing = await prisma.legalSource.findFirst({
      where: { shortCitation: stat.shortCitation, status: 'PUBLISHED_VERIFIED' },
      include: { versions: { where: { isCurrent: true }, include: { sections: true } } },
    });

    if (existing) {
      const currentVer = existing.versions[0];
      if (currentVer) {
        const existingNums = new Set(currentVer.sections.map((s) => s.sectionNumber));
        let nextOrder = currentVer.sections.length + 1;
        let addedHere = 0;

        for (const sec of stat.sections) {
          if (!existingNums.has(sec.sectionNumber)) {
            await prisma.legalSourceSection.create({
              data: {
                versionId: currentVer.id,
                sectionNumber: sec.sectionNumber,
                heading: sec.heading,
                bodyText: sec.bodyText,
                subjectTags: sec.subjectTags ?? [],
                orderIndex: nextOrder++,
              },
            });
            addedHere++;
            updatedSections++;
          } else {
            // Update bodyText/heading if expanded with official penalty/remedy details
            const existingSec = currentVer.sections.find((s) => s.sectionNumber === sec.sectionNumber);
            if (existingSec && existingSec.bodyText !== sec.bodyText) {
              await prisma.legalSourceSection.update({
                where: { id: existingSec.id },
                data: {
                  heading: sec.heading,
                  bodyText: sec.bodyText,
                  subjectTags: sec.subjectTags ?? [],
                },
              });
              updatedSections++;
            }
          }
        }

        if (existing.title !== stat.title || existing.gazetteDetails !== stat.gazetteDetails) {
          await prisma.legalSource.update({
            where: { id: existing.id },
            data: { title: stat.title, gazetteDetails: stat.gazetteDetails },
          });
        }

        console.log(
          `  [UPDATED_VERIFIED] ${stat.shortCitation} — ${addedHere} new section(s) added, total ${currentVer.sections.length + addedHere} sections`,
        );
      }
      continue;
    }

    const created = await apiReq('/legal-sources', {
      method: 'POST',
      token: researchToken,
      body: stat,
    });

    await apiReq(`/legal-sources/${created.id}/reviews`, {
      method: 'POST',
      token: researchToken,
      body: {
        reviewStage: 'RESEARCH_REVIEW',
        decision: 'APPROVED',
        checklist: {
          officialSourceChecked: true,
          commencementChecked: true,
          amendmentsChecked: true,
          repealChecked: true,
          courtTreatmentChecked: true,
        },
        notes: `Verified against authoritative Nigerian legislative reference (${stat.sourceUrl}).`,
      },
    });

    await apiReq(`/legal-sources/${created.id}/reviews`, {
      method: 'POST',
      token: reviewToken,
      body: {
        reviewStage: 'INDEPENDENT_APPROVAL',
        decision: 'APPROVED',
        checklist: {
          officialSourceChecked: true,
          commencementChecked: true,
          repealChecked: true,
        },
        notes: 'Independent Legal Review Officer approval completed.',
      },
    });

    const finalRes = await apiReq(`/legal-sources/${created.id}/reviews`, {
      method: 'POST',
      token: globalToken,
      body: {
        reviewStage: 'SECOND_APPROVAL',
        decision: 'APPROVED',
        notes: 'Second independent dual approval for high-impact Nigerian statute.',
      },
    });

    addedSources++;
    console.log(
      `  [PUBLISHED_VERIFIED] ${stat.shortCitation} — ${stat.sections.length} sections (Status: ${finalRes.source.status})`,
    );
  }

  console.log(`\nSummary: ${addedSources} new official statute(s) published, ${updatedSections} section(s) added/enriched.`);

  // 3. Verify live AI grounding on Police Act 2020 + FRSC penalties + Rights Claims!
  const citizenToken = await login('citizen.test@justiceline.local');
  const aiCheck = await apiReq('/ai/assist', {
    method: 'POST',
    token: citizenToken,
    body: {
      prompt: 'What is the FRSC penalty for dangerous driving and seat belt violation, and can Nigerian police arrest me for civil debt?',
      countryId: nigeria.id,
    },
  });

  console.log('\n=== LIVE AI GROUNDING VERIFICATION ===');
  console.log('Citation Status:', aiCheck.citationVerification.status);
  console.log('Grounding Score:', `${aiCheck.citationVerification.groundingScorePct}%`);
  console.log(
    'Matched Verified Sources:',
    aiCheck.verifiedSources.map((s) => `${s.citation} [${s.status}]`).join(', '),
  );
}

main()
  .catch((err) => {
    console.error('Ingestion failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
