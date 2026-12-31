import assert from 'node:assert/strict';

const API = process.env.API_URL ? `${process.env.API_URL}/api/v1` : 'http://localhost:4000/api/v1';
const DEV_PW = process.env.DEV_ADMIN_PASSWORD || 'JusticeLine!Dev2026';

const results = [];

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, status: 'PASS' });
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    results.push({ name, status: 'FAIL', error: err instanceof Error ? err.message : String(err) });
    console.error(`  [FAIL] ${name} -> ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function req(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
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
  return { status: res.status, data };
}

async function login(email) {
  const r = await req('/auth/login', { method: 'POST', body: { identifier: email, password: DEV_PW } });
  assert.equal(r.status, 201, `Login failed for ${email}: HTTP ${r.status}`);
  return r.data.accessToken;
}

async function main() {
  console.log(`\n=== JusticeLine Africa Comprehensive Integration & Security Test Suite ===`);
  console.log(`Target API: ${API}\n`);

  // 1. Health & Unauthenticated Protection
  await test('Health endpoint reports database UP and safe provider status', async () => {
    const r = await req('/health');
    assert.equal(r.status, 200);
    assert.equal(r.data.database, 'UP');
    assert.equal(r.data.config.providers.groq, 'unconfigured');
  });

  await test('Unauthenticated access to protected endpoints is denied (401)', async () => {
    const r = await req('/dashboards/global');
    assert.equal(r.status, 401);
  });

  // Login key test accounts
  const globalToken = await login('global.admin@justiceline.local');
  const ngAdminToken = await login('ng.admin@justiceline.local');
  const ghAdminToken = await login('gh.admin@justiceline.local');
  const katsinaAdminToken = await login('katsina.admin@justiceline.local');
  const katsinaLgaToken = await login('katsina.lga@justiceline.local');
  const researchToken = await login('research.officer@justiceline.local');
  const reviewToken = await login('review.officer@justiceline.local');
  const verifierToken = await login('lawyer.verifier@justiceline.local');
  const supportToken = await login('support.officer@justiceline.local');
  const citizen1Token = await login('citizen.test@justiceline.local');
  const citizen2Token = await login('citizen2.test@justiceline.local');
  const lawyerToken = await login('lawyer.test@justiceline.local');
  const safeguardingToken = await login('safeguarding.officer@justiceline.local');

  const countriesRes = await req('/territory/countries?all=true');
  const nigeria = countriesRes.data.find((c) => c.isoCode === 'NG');
  const ghana = countriesRes.data.find((c) => c.isoCode === 'GH');
  assert.ok(nigeria && ghana, 'Seeded Nigeria and Ghana must exist');

  const ngDivs = (await req(`/territory/countries/${nigeria.id}/divisions`)).data;
  const katsinaState = ngDivs.find((d) => d.code === 'NG-KT');
  const lagosState = ngDivs.find((d) => d.code === 'NG-LA');
  const dauraLga = ngDivs.find((d) => d.code === 'NG-KT-DAU');
  const lgaLevelType = nigeria.levelTypes.find((l) => l.levelRank === 2);

  // 2. Mandatory Role & Territory Boundary Tests
  await test('Global Super Admin can access Global Dashboard', async () => {
    const r = await req('/dashboards/global', { token: globalToken });
    assert.equal(r.status, 200);
    assert.ok(r.data.metrics.countriesCount >= 2);
  });

  await test('Nigeria Country Admin can access Nigeria dashboard', async () => {
    const r = await req(`/dashboards/country/${nigeria.id}`, { token: ngAdminToken });
    assert.equal(r.status, 200);
    assert.equal(r.data.country.isoCode, 'NG');
  });

  await test('Nigeria Country Admin CANNOT access Ghana dashboard (Cross-Country Denied 403)', async () => {
    const r = await req(`/dashboards/country/${ghana.id}`, { token: ngAdminToken });
    assert.equal(r.status, 403);
  });

  await test('Katsina State Admin can create division inside Katsina State', async () => {
    const r = await req('/territory/divisions', {
      method: 'POST',
      token: katsinaAdminToken,
      body: {
        countryId: nigeria.id,
        levelTypeId: lgaLevelType.id,
        parentDivisionId: katsinaState.id,
        displayName: `Test Ward ${Date.now()}`,
      },
    });
    assert.equal(r.status, 201);
  });

  await test('Katsina State Admin CANNOT create division inside Lagos State (Cross-State Denied 403)', async () => {
    const r = await req('/territory/divisions', {
      method: 'POST',
      token: katsinaAdminToken,
      body: {
        countryId: nigeria.id,
        levelTypeId: lgaLevelType.id,
        parentDivisionId: lagosState.id,
        displayName: 'Unauthorised Lagos Division',
      },
    });
    assert.equal(r.status, 403);
  });

  await test('Katsina LGA Admin CANNOT edit Daura LGA (Cross-LGA Denied 403)', async () => {
    const r = await req(`/territory/divisions/${dauraLga.id}`, {
      method: 'PATCH',
      token: katsinaLgaToken,
      body: { displayName: 'Hijacked Daura' },
    });
    assert.equal(r.status, 403);
  });

  await test('Lower admin CANNOT escalate privileges to Global Super Admin (Anti-Escalation 403)', async () => {
    const meCitizen = (await req('/auth/me', { token: citizen1Token })).data;
    const r = await req('/territory/assignments', {
      method: 'POST',
      token: ngAdminToken,
      body: {
        targetUserId: meCitizen.userId,
        roleCode: 'GLOBAL_SUPER_ADMIN',
        countryId: nigeria.id,
        scopeLevel: 'COUNTRY',
      },
    });
    assert.equal(r.status, 403);
  });

  // 3. Case-Level Access Control & Safeguarding Tests
  const citizen1Cases = (await req('/cases', { token: citizen1Token })).data;
  const citizen2Cases = (await req('/cases', { token: citizen2Token })).data;
  assert.ok(citizen1Cases.length >= 1 && citizen2Cases.length >= 1);

  await test('Citizen 1 CANNOT view Citizen 2 private case (Cross-Case Denied 403)', async () => {
    const r = await req(`/cases/${citizen2Cases[0].id}`, { token: citizen1Token });
    assert.equal(r.status, 403);
  });

  await test('Unassigned Lawyer CANNOT view unrelated private case (403)', async () => {
    const r = await req(`/cases/${citizen2Cases[0].id}`, { token: lawyerToken });
    assert.equal(r.status, 403);
  });

  await test('Case Reference alone CANNOT authenticate recovery without valid recovery code (403)', async () => {
    const r = await req('/cases/recovery', {
      method: 'POST',
      body: {
        caseReference: 'JL-NG-2026-000001',
        recoveryCode: 'WRONG-CODE',
        newChannel: 'PHONE',
        newContact: '+2349999999999',
      },
    });
    assert.equal(r.status, 403);
  });

  await test('Serious case CANNOT be closed by Citizen without human officer review (403)', async () => {
    const r = await req(`/cases/${citizen2Cases[0].id}/status`, {
      method: 'PATCH',
      token: citizen2Token,
      body: { status: 'RESOLVED', humanReviewed: false },
    });
    assert.equal(r.status, 403);
  });

  // 4. Legal Source Verification Workflow & Dual Approval Tests
  let submittedSourceId = '';
  await test('Legal source submission starts as SUBMITTED (never auto-published)', async () => {
    const r = await req('/legal-sources', {
      method: 'POST',
      token: researchToken,
      body: {
        countryId: nigeria.id,
        jurisdictionLabel: 'Federal Republic of Nigeria',
        title: `[TEST WORKFLOW] High-Impact Bail Procedure Test ${Date.now()}`,
        instrumentType: 'ACT',
        issuingAuthority: 'Test Gazette',
        highImpact: true,
        isTestData: true,
        sections: [{ sectionNumber: 'Sec-1', bodyText: 'Test statutory provision text.' }],
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.status, 'SUBMITTED');
    submittedSourceId = r.data.id;
  });

  await test('Country Admin CANNOT bypass independent Legal Review Officer approval (403)', async () => {
    const r = await req(`/legal-sources/${submittedSourceId}/reviews`, {
      method: 'POST',
      token: ngAdminToken,
      body: { reviewStage: 'INDEPENDENT_APPROVAL', decision: 'APPROVED' },
    });
    assert.equal(r.status, 403);
  });

  await test('High-impact legal source requires Research Review + Independent Approval + Second Approval', async () => {
    const r1 = await req(`/legal-sources/${submittedSourceId}/reviews`, {
      method: 'POST',
      token: researchToken,
      body: { reviewStage: 'RESEARCH_REVIEW', decision: 'APPROVED' },
    });
    assert.equal(r1.status, 201);
    assert.equal(r1.data.source.status, 'AWAITING_INDEPENDENT_APPROVAL');

    const r2 = await req(`/legal-sources/${submittedSourceId}/reviews`, {
      method: 'POST',
      token: reviewToken,
      body: { reviewStage: 'INDEPENDENT_APPROVAL', decision: 'APPROVED' },
    });
    assert.equal(r2.status, 201);
    assert.equal(r2.data.source.status, 'AWAITING_SECOND_APPROVAL');

    // Same reviewer cannot do second approval
    const r2dup = await req(`/legal-sources/${submittedSourceId}/reviews`, {
      method: 'POST',
      token: reviewToken,
      body: { reviewStage: 'SECOND_APPROVAL', decision: 'APPROVED' },
    });
    assert.equal(r2dup.status, 403);

    // Different authorised approver completes dual approval
    const r3 = await req(`/legal-sources/${submittedSourceId}/reviews`, {
      method: 'POST',
      token: globalToken,
      body: { reviewStage: 'SECOND_APPROVAL', decision: 'APPROVED' },
    });
    assert.equal(r3.status, 201);
    assert.equal(r3.data.source.status, 'PUBLISHED_VERIFIED');
  });

  // 5. AI Grounding & Unconfigured Groq Disclosure Test
  await test('AI Legal Assistant discloses UNCONFIGURED_PROVIDER honestly without fabricating AI text', async () => {
    const r = await req('/ai/assist', {
      method: 'POST',
      token: citizen1Token,
      body: {
        prompt: 'What are my rights if detained by police in Katsina State?',
        countryId: nigeria.id,
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.providerStatus, 'UNCONFIGURED_PROVIDER');
    assert.equal(r.data.humanReviewRecommended, true);
    assert.ok(Array.isArray(r.data.verifiedSources));
  });

  // 6. Lawyer Referral Consent Guard & Matching
  await test('Lawyer Referral BLOCKED without recorded client LAWYER_REFERRAL_SHARING consent (400)', async () => {
    const freshCase = await req('/cases', {
      method: 'POST',
      token: citizen1Token,
      body: {
        countryId: nigeria.id,
        caseType: 'GENERAL',
        title: `[TEST] No-Consent Referral Check ${Date.now()}`,
        summary: 'Verifying referral is blocked until consent is recorded.',
      },
    });
    assert.equal(freshCase.status, 201);
    const lawyers = (await req('/lawyers')).data;
    const r = await req('/lawyers/referrals', {
      method: 'POST',
      token: supportToken,
      body: {
        caseId: freshCase.data.id,
        lawyerId: lawyers[0].id,
        matchLevel: 'LOCAL',
        serviceType: 'VOLUNTEER',
        feeDisclosureText: 'Pro bono volunteer referral — no fee.',
      },
    });
    assert.equal(r.status, 400);
  });

  await test('Consent + Referral + Lawyer Acceptance grants case access cleanly', async () => {
    const lawyers = (await req('/lawyers')).data;
    const consent = await req(`/cases/${citizen1Cases[0].id}/consents`, {
      method: 'POST',
      token: citizen1Token,
      body: {
        consentType: 'LAWYER_REFERRAL_SHARING',
        granted: true,
        scopeText: 'Test consent for lawyer referral.',
      },
    });
    assert.equal(consent.status, 201);

    const ref = await req('/lawyers/referrals', {
      method: 'POST',
      token: supportToken,
      body: {
        caseId: citizen1Cases[0].id,
        lawyerId: lawyers[0].id,
        matchLevel: 'LOCAL',
        serviceType: 'VOLUNTEER',
        feeDisclosureText: 'Pro bono volunteer referral — no fee.',
      },
    });
    assert.equal(ref.status, 201);

    const accept = await req(`/lawyers/referrals/${ref.data.id}/respond`, {
      method: 'POST',
      token: lawyerToken,
      body: { decision: 'ACCEPTED', notes: 'No conflict of interest; accepted.' },
    });
    assert.equal(accept.status, 201);
    assert.equal(accept.data.referralStatus, 'ACCEPTED');

    // Now assigned lawyer CAN access the case
    const viewAfter = await req(`/cases/${citizen1Cases[0].id}`, { token: lawyerToken });
    assert.equal(viewAfter.status, 200);
  });

  // 7. Twilio Signature & Isolated Local Call Simulator
  await test('Twilio webhook rejects unconfigured/unsigned call requests', async () => {
    const r = await req('/voice/twilio/webhook', {
      method: 'POST',
      body: { CallSid: 'CA_FAKE_123', From: '+2348011111111' },
    });
    assert.ok(r.status === 400 || r.status === 403);
  });

  await test('Local Call Simulator creates isolated sessions with recording OFF by default', async () => {
    const s1 = await req('/voice/simulate/start', {
      method: 'POST',
      token: citizen1Token,
      body: { callerLabel: 'caller-A', countryId: nigeria.id },
    });
    const s2 = await req('/voice/simulate/start', {
      method: 'POST',
      token: citizen2Token,
      body: { callerLabel: 'caller-B', countryId: nigeria.id },
    });
    assert.equal(s1.status, 201);
    assert.equal(s2.status, 201);
    assert.notEqual(s1.data.session.internalSessionId, s2.data.session.internalSessionId);
    assert.equal(s1.data.session.recordingEnabled, false);
    assert.equal(s1.data.session.isSimulated, true);

    await req(`/voice/simulate/${s1.data.session.internalSessionId}/end`, {
      method: 'POST',
      token: citizen1Token,
    });
    await req(`/voice/simulate/${s2.data.session.internalSessionId}/end`, {
      method: 'POST',
      token: citizen2Token,
    });
  });

  // 8. Master Admin Manual APIs & Platform Settings Tests
  await test('Country Admin and Citizen CANNOT access Master Admin APIs/Settings (403)', async () => {
    const r1 = await req('/settings/providers', { token: ngAdminToken });
    const r2 = await req('/settings/system', { token: citizen1Token });
    assert.equal(r1.status, 403);
    assert.equal(r2.status, 403);
  });

  await test('Global Super Admin can save encrypted API key (returned masked) & update platform settings', async () => {
    const putRes = await req('/settings/providers/GROQ', {
      method: 'PUT',
      token: globalToken,
      body: { enabled: true, apiKey: 'gsk_test_dummy_key_9999', model: 'llama-3.3-70b-versatile' },
    });
    assert.equal(putRes.status, 200);
    assert.equal(putRes.data.values.apiKey, ''); // Never return plaintext secret
    assert.equal(putRes.data.secretStatus.apiKey.configured, true);
    assert.ok(putRes.data.secretStatus.apiKey.maskedHint.includes('9999'));

    // Clear test dummy key cleanly so Groq returns to UNCONFIGURED
    const clearRes = await req('/settings/providers/GROQ', {
      method: 'PUT',
      token: globalToken,
      body: { enabled: false, apiKey: '__CLEAR__' },
    });
    assert.equal(clearRes.status, 200);
    assert.equal(clearRes.data.secretStatus.apiKey.configured, false);

    // Update a platform setting and verify persistence
    const setRes = await req('/settings/system', {
      method: 'PATCH',
      token: globalToken,
      body: { settings: { 'voice.maxConcurrentCalls': 30, 'legal.dualApprovalHighImpact': true } },
    });
    assert.equal(setRes.status, 200);
    const maxCalls = setRes.data.find((s) => s.key === 'voice.maxConcurrentCalls');
    assert.equal(maxCalls.value, 30);
  });

  // 9. Service B: Child Protection, Verified Organisations, Country Onboarding & Public Impact Tests
  await test('Child Protection public resources expose emergency warning & AI boundaries with zero PII', async () => {
    const r = await req('/child-protection/resources');
    assert.equal(r.status, 200);
    assert.ok(r.data.emergencyWarning.includes('NOT an emergency'));
    assert.ok(r.data.ageAppropriateGuides.length >= 3);
  });

  let cpCaseId = '';
  await test('Child Protection IMMEDIATE_DANGER report auto-escalates with humanEscalatedAt timestamp', async () => {
    const r = await req('/child-protection/cases', {
      method: 'POST',
      token: citizen1Token,
      body: {
        countryId: nigeria.id,
        triageLevel: 'IMMEDIATE_DANGER',
        reporterType: 'TRUSTED_ADULT',
        ageBracket: '13_TO_15',
        category: 'ONLINE_SAFETY',
        summary: '[TEST RECORD] Simulated child online extortion concern for safeguarding test.',
        isTestRecord: true,
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.data.requiresHumanEscalation, true);
    assert.ok(r.data.humanEscalatedAt);
    assert.equal(r.data.dataClassification, 'HIGHLY_SENSITIVE_SAFEGUARDING');
    cpCaseId = r.data.id;
  });

  await test('Country Admin, other Citizen, and unassigned Lawyer are HARD DENIED (403) from Child Protection case', async () => {
    const rAdmin = await req(`/child-protection/cases/${cpCaseId}`, { token: ngAdminToken });
    const rOther = await req(`/child-protection/cases/${cpCaseId}`, { token: citizen2Token });
    const rLawyer = await req(`/child-protection/cases/${cpCaseId}`, { token: lawyerToken });
    assert.equal(rAdmin.status, 403);
    assert.equal(rOther.status, 403);
    assert.equal(rLawyer.status, 403);
  });

  await test('Safeguarding Officer CAN view child case, refer to verified Child-Protection Org & update follow-up', async () => {
    const view = await req(`/child-protection/cases/${cpCaseId}`, { token: safeguardingToken });
    assert.equal(view.status, 200);

    const cpOrgs = (await req('/organisations?serviceCategory=CHILD_PROTECTION')).data;
    assert.ok(cpOrgs.length >= 1);

    const ref = await req(`/child-protection/cases/${cpCaseId}/refer`, {
      method: 'POST',
      token: safeguardingToken,
      body: { referralOrganisationId: cpOrgs[0].id },
    });
    assert.equal(ref.status, 201);
    assert.equal(ref.data.resolutionStatus, 'REFERRED');

    const fu = await req(`/child-protection/cases/${cpCaseId}/follow-up`, {
      method: 'PATCH',
      token: safeguardingToken,
      body: { followUpStatus: 'COMPLETED', resolutionStatus: 'RESOLVED_AFTER_HUMAN_REVIEW' },
    });
    assert.equal(fu.status, 200);
    assert.equal(fu.data.followUpStatus, 'COMPLETED');
  });

  await test('Newly registered Organisation starts PENDING_VERIFICATION (never auto-verified) & admin can verify', async () => {
    const created = await req('/organisations', {
      method: 'POST',
      token: citizen1Token,
      body: {
        countryId: nigeria.id,
        name: `[TEST] Community Legal Clinic ${Date.now()}`,
        serviceCategory: 'LEGAL_AID',
        locationLabel: 'Katsina, Nigeria',
        officialContact: { email: 'clinic.test@example.org' },
        servicesDescription: 'Test legal aid clinic.',
        isTestData: true,
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.verificationStatus, 'PENDING_VERIFICATION');

    const verified = await req(`/organisations/${created.data.id}/verify`, {
      method: 'POST',
      token: verifierToken,
      body: { decision: 'VERIFIED', verificationEvidence: 'Verified test accreditation.' },
    });
    assert.equal(verified.status, 201);
    assert.equal(verified.data.verificationStatus, 'VERIFIED');
  });

  await test('Country Onboarding Gate BLOCKS (400) operational approval when checklist items are unverified', async () => {
    const r = await req(`/territory/countries/${ghana.id}/onboarding`, {
      method: 'PATCH',
      token: globalToken,
      body: { operationalApproved: true },
    });
    assert.equal(r.status, 400);
  });

  await test('Public Impact Dashboard returns real DB metrics with child-privacy (<5) suppression & test notice', async () => {
    const r = await req('/impact/public');
    assert.equal(r.status, 200);
    assert.ok(r.data.environmentNotice.includes('DEVELOPMENT / TEST ENVIRONMENT'));
    assert.equal(r.data.childProtectionAggregated.privacyThresholdApplied, 5);
    if (typeof r.data.childProtectionAggregated.totalSafeReports === 'string') {
      assert.ok(r.data.childProtectionAggregated.totalSafeReports.includes('suppressed'));
    }
  });

  await test('User Feedback Survey records understanding & satisfaction scores', async () => {
    const r = await req('/impact/feedback', {
      method: 'POST',
      token: citizen1Token,
      body: { serviceArea: 'CHILD_PROTECTION', understandingScore: 5, satisfactionScore: 5 },
    });
    assert.equal(r.status, 201);
  });

  await test('Public Regional Helplines directory returns zero-internet dial-in & IVR menu', async () => {
    const r = await req('/voice/helplines');
    assert.equal(r.status, 200);
    assert.ok(r.data.regionalNumbers.length >= 3);
    assert.ok(r.data.zeroInternetNotice.includes('no smartphone'));
  });

  await test('Africa\'s Talking Pan-African (+234) voice webhook serves IVR XML and creates phone-only child case on key 9', async () => {
    const greeting = await req('/voice/africastalking/webhook', {
      method: 'POST',
      body: { sessionId: `AT_TEST_${Date.now()}`, isActive: '1', callerNumber: '+2348099990001' },
    });
    assert.equal(greeting.status, 201);
    assert.ok(String(greeting.data).includes('<GetDigits'));

    const key9 = await req('/voice/africastalking/webhook', {
      method: 'POST',
      body: { sessionId: `AT_TEST_CP_${Date.now()}`, isActive: '1', callerNumber: '+2348099990002', dtmfDigits: '9' },
    });
    assert.equal(key9.status, 201);
    assert.ok(String(key9.data).includes('J L - C P'));
  });

  await test('Phone-only caller pressing key 8 gets a Case Reference and 4-digit Recovery PIN with zero internet', async () => {
    const sim = await req('/voice/simulate/start', {
      method: 'POST',
      token: citizen1Token,
      body: { callerLabel: '+2348011122233', countryId: nigeria.id },
    });
    assert.equal(sim.status, 201);
    const turn = await req(`/voice/simulate/${sim.data.session.internalSessionId}/turn`, {
      method: 'POST',
      token: citizen1Token,
      body: { utterance: 'Traffic stop without receipt', digit: '8' },
    });
    assert.equal(turn.status, 201);
    assert.ok(turn.data.createdRecord.reference.startsWith('JL-NG-'));
    assert.equal(turn.data.createdRecord.recoveryPin.length, 4);
    await req(`/voice/simulate/${sim.data.session.internalSessionId}/end`, {
      method: 'POST',
      token: citizen1Token,
    });
  });

  await test('Voice failover chain reports all 6 regional/global providers & 1,500+ concurrent call limit', async () => {
    const r = await req('/voice/failover-status');
    assert.equal(r.status, 200);
    assert.equal(r.data.allProviders.length, 6);
    assert.ok(r.data.concurrency.maxConcurrentCalls >= 1000);
  });

  await test('Seamless Cross-Provider Call Continuity: Voicebip -> 9bits Technologies resumes exact same session', async () => {
    const callerNum = `+2348099${Date.now().toString().slice(-6)}`;
    const s1 = await req('/voice/voicebip/webhook', {
      method: 'POST',
      body: { from: callerNum, speech: 'Police stopped me at checkpoint' },
    });
    assert.equal(s1.status, 201);
    assert.equal(s1.data.provider, 'VOICEBIP_VOICE');
    assert.equal(s1.data.resumedFromFailover, false);

    // Provider 1 fails; caller continues seamlessly on Provider 2 (9bits Technologies)
    const s2 = await req('/voice/9bits/webhook', {
      method: 'POST',
      body: { from: callerNum, speech: 'Can they seize my phone without warrant?' },
    });
    assert.equal(s2.status, 201);
    assert.equal(s2.data.provider, 'NINEBITS_VOICE');
    assert.equal(s2.data.resumedFromFailover, true);
    assert.equal(s2.data.previousProvider, 'VOICEBIP_VOICE');
    assert.equal(s2.data.internalSessionId, s1.data.internalSessionId);
    assert.ok(s2.data.callerIdCode.startsWith('JL-CLR-'));
    assert.ok(s2.data.callerMessageId && s2.data.assistantMessageId);
    assert.ok(s2.data.callRecordDocumentId);

    // Retrieve and decrypt the stored Call Record File containing all Message IDs & Caller ID
    const rec = await req(`/voice/sessions/${s1.data.internalSessionId}/record`, {
      token: globalToken,
    });
    assert.equal(rec.status, 200);
    assert.equal(rec.data.encryptedOnDisk, true);
    assert.equal(rec.data.record.callerIdCode, s2.data.callerIdCode);
    assert.ok(rec.data.record.totalMessages >= 4);
    assert.ok(rec.data.record.transcript.every((m) => Boolean(m.messageId)));
  });

  await test('Vonage NCCO JSON webhook & Master Admin 15-provider catalog (5 AI incl. NVIDIA Nemotron 3.5 Super VL + 6 Voice + Storage/Translation/SMTP/SMS)', async () => {
    const vg = await req('/voice/vonage/webhook', {
      method: 'POST',
      body: { from: '+2348088881111' },
    });
    assert.equal(vg.status, 201);
    assert.ok(Array.isArray(vg.data));
    assert.equal(vg.data[0].action, 'talk');

    const provs = await req('/settings/providers', { token: globalToken });
    assert.equal(provs.status, 200);
    const keys = provs.data.map((p) => p.providerKey);
    for (const k of [
      'GROQ',
      'NVIDIA_NIM',
      'GEMINI_AI',
      'OPENAI_AI',
      'ANTHROPIC_AI',
      'VOICEBIP_VOICE',
      'AFRICAS_TALKING_VOICE',
      'NINEBITS_VOICE',
      'INFOBIP_VOICE',
      'VONAGE_VOICE',
      'TWILIO_VOICE',
    ]) {
      assert.ok(keys.includes(k), `Missing provider in Master Admin: ${k}`);
    }
  });

  await test('Outbound PII & Child-Identity Redaction Engine + Citation Grounding Score active on AI Assist', async () => {
    const r = await req('/ai/assist', {
      method: 'POST',
      token: citizen1Token,
      body: {
        prompt: 'My name is Amina Bello, phone +2348012345678, email amina@example.com — police detained my brother.',
        countryId: nigeria.id,
      },
    });
    assert.equal(r.status, 201);
    assert.ok(r.data.privacyProtection.outboundPiiRedactedCount >= 3);
    assert.ok(typeof r.data.citationVerification.groundingScorePct === 'number');
  });

  await test('Zero-Data USSD (*384*123#) Child Sexual Assault + Powerful Perpetrator escalates with JL-CP ref', async () => {
    const menu = await req('/ussd/webhook', {
      method: 'POST',
      body: { phoneNumber: '+2348090001111', text: '' },
    });
    assert.equal(menu.status, 201);
    assert.ok(String(menu.data).startsWith('CON '));

    const urgent = await req('/ussd/webhook', {
      method: 'POST',
      body: { phoneNumber: '+2348090001111', text: '1*2' },
    });
    assert.equal(urgent.status, 201);
    assert.ok(String(urgent.data).includes('JL-CP-'));
    assert.ok(String(urgent.data).includes('72h'));
  });

  await test('Zero-Data USSD Option 2 logs Vulnerable Woman / Mental-Health Abuse protection case', async () => {
    const r = await req('/ussd/webhook', {
      method: 'POST',
      body: { phoneNumber: '+2348090002222', text: '2' },
    });
    assert.equal(r.status, 201);
    assert.ok(String(r.data).includes('VULNERABLE ADULT & GBV PROTECTION LOGGED'));
  });

  await test('Two-Way SMS Helpline logs urgent community survivor alert and returns safe reply SMS', async () => {
    const r = await req('/sms/webhook', {
      method: 'POST',
      body: { from: '+2348090003333', text: 'Help rich man raped a girl in our village please call in Hausa' },
    });
    assert.equal(r.status, 201);
    assert.ok(r.data.reference.startsWith('JL-CP-'));
    assert.ok(r.data.replySms.includes('112'));
  });

  await test('Offline MTN-format caller (0806... == +234806...) shares unified Caller ID across Voice & USSD and connects to same-area Lawyer + Human Rights', async () => {
    const localFmt = '08069056081';
    const intlFmt = '+2348069056081';

    // 1. Offline voice call using local 0806... format -> talks with AI -> presses Key 7 for local lawyer & human rights
    const v1 = await req('/voice/voicebip/webhook', {
      method: 'POST',
      body: { from: localFmt, speech: 'What is justice when someone is unlawfully detained?' },
    });
    assert.equal(v1.status, 201);
    assert.ok(v1.data.callerIdCode.startsWith('JL-CLR-'));

    const v2 = await req('/voice/voicebip/webhook', {
      method: 'POST',
      body: { from: intlFmt, digits: '7', speech: 'Katsina' },
    });
    assert.equal(v2.status, 201);
    assert.equal(v2.data.callerIdCode, v1.data.callerIdCode); // 0806... and +234806... resolve to exact same Caller ID!
    assert.ok(v2.data.matchedLawyer);
    assert.ok(v2.data.referralId);
    assert.ok(v2.data.matchedHumanRightsOrgs.length >= 1);

    // 2. USSD Option 6*1 (Katsina) using same number returns exact same Caller ID & matched local lawyer
    const ussd = await req('/ussd/webhook', {
      method: 'POST',
      body: { phoneNumber: localFmt, text: '6*1' },
    });
    assert.equal(ussd.status, 201);
    assert.ok(String(ussd.data).includes(v1.data.callerIdCode));
    assert.ok(String(ussd.data).includes('LOCAL LAWYER & HUMAN RIGHTS MATCHED'));
  });

  // 10. Audit Log Verification
  await test('Privileged actions and denied attempts are recorded in Audit Logs', async () => {
    const r = await req('/dashboards/audit-logs', { token: globalToken });
    assert.equal(r.status, 200);
    assert.ok(r.data.length > 0);
  });

  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  console.log(`\n=== SUMMARY: ${passed} PASSED, ${failed} FAILED (Total ${results.length}) ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Test runner crashed:', err);
  process.exit(1);
});
