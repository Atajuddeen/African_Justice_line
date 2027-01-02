'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Briefcase,
  Sparkles,
  BookOpen,
  Users,
  Globe2,
  PhoneCall,
  Lock,
  AlertTriangle,
  KeyRound,
  Sliders,
  Menu,
  X,
  LogOut,
  CheckCircle2,
  Scale,
  Upload,
  Send,
  ShieldAlert,
  ArrowRight,
  FileCheck2,
  HeartHandshake,
  Printer,
  Wand2,
  Building2,
  Star,
} from 'lucide-react';
import { API_BASE, apiFetch, clearSession, getSession } from '@/lib/api';
import { MasterAdminSettingsPanel } from '@/components/MasterAdminSettingsPanel';
import { ChildProtectionPanel } from '@/components/ChildProtectionPanel';
import { GuidedIntakeWizard } from '@/components/GuidedIntakeWizard';
import { AdminManagementPanel } from '@/components/AdminManagementPanel';
import { FeedbackAndQualityPanel } from '@/components/FeedbackAndQualityPanel';
import { VoiceMicButton, ReadAloudButton } from '@/components/VoiceAndSafetyTools';

type NavKey =
  | 'overview'
  | 'intake'
  | 'master_apis'
  | 'master_settings'
  | 'admin_mgmt'
  | 'cases'
  | 'child_protection'
  | 'ai'
  | 'legal'
  | 'lawyers'
  | 'feedback_quality'
  | 'territory'
  | 'voice'
  | 'security';

function getPortalMeta(roles: string[]) {
  if (roles.includes('GLOBAL_SUPER_ADMIN') || roles.includes('TECHNICAL_ADMIN')) {
    return { title: 'Master Admin Portal', accent: 'bg-emerald-600', tier: 'Global Control' };
  }
  if (roles.includes('COUNTRY_ADMIN')) {
    return { title: 'Country Admin Portal', accent: 'bg-teal-700', tier: 'Country Governance' };
  }
  if (roles.includes('STATE_ADMIN') || roles.includes('LGA_ADMIN') || roles.includes('CITY_COORDINATOR')) {
    return { title: 'Territory Admin Portal', accent: 'bg-cyan-700', tier: 'Sub-National Operations' };
  }
  if (
    roles.some((r) =>
      [
        'LEGAL_RESEARCH_OFFICER',
        'LEGAL_REVIEW_OFFICER',
        'LAWYER_VERIFICATION_OFFICER',
        'CUSTOMER_SUPPORT_OFFICER',
        'SAFEGUARDING_OFFICER',
      ].includes(r),
    )
  ) {
    return { title: 'Legal Operations Portal', accent: 'bg-indigo-700', tier: 'Verification & Support' };
  }
  if (roles.includes('LAWYER') || roles.includes('INTERNATIONAL_LEGAL_EXPERT')) {
    return { title: 'Lawyer Workspace', accent: 'bg-slate-800', tier: 'Verified Practice' };
  }
  if (roles.some((r) => ['LEGAL_RESEARCHER', 'LAW_STUDENT', 'ACADEMIC_RESEARCHER'].includes(r))) {
    return { title: 'Legal Research Portal', accent: 'bg-amber-700', tier: 'Research Workbench' };
  }
  return { title: 'Citizen Rights Portal', accent: 'bg-brand-700', tier: 'Protected Assistance' };
}

export default function DashboardPage() {
  const [me, setMe] = useState<any>(null);
  const [nav, setNav] = useState<NavKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Live DB data
  const [dashData, setDashData] = useState<any>(null);
  const [cases, setCases] = useState<any[]>([]);
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [countries, setCountries] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [legalOps, setLegalOps] = useState<any>(null);
  const [referrals, setReferrals] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [mfaSetup, setMfaSetup] = useState<any>(null);
  const [mfaCode, setMfaCode] = useState('');

  // Form states
  const [newCase, setNewCase] = useState({
    countryId: '',
    caseType: 'TRAFFIC_FRSC',
    title: '',
    summary: '',
    urgencyLevel: 'STANDARD',
    agencyName: 'FRSC',
    actionTaken: 'STOP',
  });
  const [msgText, setMsgText] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResult, setAiResult] = useState<any>(null);
  const [rpInstitution, setRpInstitution] = useState('FRSC');
  const [rpAction, setRpAction] = useState('Vehicle impoundment at checkpoint');
  const [rpLocation, setRpLocation] = useState('Katsina State, Nigeria');
  const [rpResult, setRpResult] = useState<any>(null);
  const [newSource, setNewSource] = useState({
    countryId: '',
    jurisdictionLabel: 'Federal Republic of Nigeria',
    title: '',
    shortCitation: '',
    instrumentType: 'ACT',
    issuingAuthority: 'National Assembly',
    highImpact: false,
    sectionNumber: 'Section 1',
    bodyText: '',
  });
  const [newDivision, setNewDivision] = useState({
    countryId: '',
    levelTypeId: '',
    displayName: '',
  });
  const [newCountry, setNewCountry] = useState({
    isoCode: '',
    name: '',
    officialName: '',
    phonePrefix: '',
    currencyCode: '',
  });
  const [simSession, setSimSession] = useState<any>(null);
  const [outboundPhone, setOutboundPhone] = useState('+2348069056081');
  const [outboundMode, setOutboundMode] = useState<'LAWYER_RESEARCH' | 'EVIDENCE_PREP' | 'CITIZEN_ASSIST'>('LAWYER_RESEARCH');
  const [outboundLang, setOutboundLang] = useState('en');
  const [outboundCalling, setOutboundCalling] = useState(false);
  const [outboundResult, setOutboundResult] = useState<any>(null);
  const [bridgeClientPhone, setBridgeClientPhone] = useState('');
  const [bridgeLawyerPhone, setBridgeLawyerPhone] = useState('+2348069056081');
  const [bridgeCaseRef, setBridgeCaseRef] = useState('');
  const [bridgingConference, setBridgingConference] = useState(false);
  const [bridgeResult, setBridgeResult] = useState<any>(null);
  const [simUtterance, setSimUtterance] = useState('');
  const [simReply, setSimReply] = useState<any>(null);
  const [simTranscript, setSimTranscript] = useState<Array<{ speaker: string; messageId?: string; text: string }>>([]);
  const [callRecords, setCallRecords] = useState<any[]>([]);
  const [loadingCallRecords, setLoadingCallRecords] = useState(false);
  const [slaAlerts, setSlaAlerts] = useState<any>({ overdueCount: 0, alerts: [] });
  const [lawyerAvailableNow, setLawyerAvailableNow] = useState(true);
  const [togglingAvail, setTogglingAvail] = useState(false);
  const [translateForm, setTranslateForm] = useState({
    sourceLanguage: 'ha',
    targetLanguage: 'en',
    text: '',
  });
  const [translateResult, setTranslateResult] = useState<any>(null);
  const [matchCaseId, setMatchCaseId] = useState('');
  const [matchResult, setMatchResult] = useState<any>(null);
  const [lawyerApp, setLawyerApp] = useState({
    fullLegalName: '',
    nationality: 'Nigerian',
    qualificationCountry: 'Nigeria',
    regulatorName: 'Nigerian Bar Association (NBA)',
    registrationNumber: '',
    yearsOfExperience: 3,
    feeStructureNotes: 'Pro bono for qualifying legal aid; private fees disclosed upfront.',
  });

  useEffect(() => {
    const sess = getSession();
    if (!sess) {
      window.location.href = '/login';
      return;
    }
    loadInitial();
  }, []);

  async function loadInitial() {
    setError('');
    try {
      const [profile, countryList, caseList] = await Promise.all([
        apiFetch('/auth/me'),
        apiFetch('/territory/countries?all=true'),
        apiFetch('/cases').catch(() => []),
      ]);
      setMe(profile);
      setCountries(countryList);
      setCases(caseList);

      const defaultCountryId = profile.territories?.[0]?.countryId || countryList[0]?.id || '';
      setNewCase((p) => ({ ...p, countryId: defaultCountryId }));
      setNewSource((p) => ({ ...p, countryId: defaultCountryId }));
      setNewDivision((p) => ({
        ...p,
        countryId: defaultCountryId,
        levelTypeId: countryList[0]?.levelTypes?.[0]?.id || '',
      }));

      if (defaultCountryId) {
        apiFetch(`/territory/countries/${defaultCountryId}/divisions`)
          .then(setDivisions)
          .catch(() => {});
      }

      if (profile.roles.includes('GLOBAL_SUPER_ADMIN')) {
        apiFetch('/dashboards/global').then(setDashData).catch(() => {});
      } else if (profile.roles.includes('COUNTRY_ADMIN') && defaultCountryId) {
        apiFetch(`/dashboards/country/${defaultCountryId}`).then(setDashData).catch(() => {});
      } else if (
        profile.roles.some((r: string) => ['STATE_ADMIN', 'LGA_ADMIN', 'CITY_COORDINATOR'].includes(r))
      ) {
        apiFetch('/dashboards/territory').then(setDashData).catch(() => {});
      }

      apiFetch('/dashboards/legal-ops').then(setLegalOps).catch(() => {});
      apiFetch('/lawyers/referrals/mine').then(setReferrals).catch(() => {});
      apiFetch('/dashboards/audit-logs').then(setAuditLogs).catch(() => {});
      if (
        profile.roles.includes('GLOBAL_SUPER_ADMIN') ||
        (profile.permissions || []).includes('CALL_MANAGE')
      ) {
        apiFetch('/voice/sessions')
          .then((rows) => setCallRecords(Array.isArray(rows) ? rows : []))
          .catch(() => {});
        apiFetch('/voice/sla-alerts')
          .then((s) => setSlaAlerts(s || { overdueCount: 0, alerts: [] }))
          .catch(() => {});
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load workspace.');
    }
  }

  async function openCase(id: string) {
    setError('');
    try {
      const detail = await apiFetch(`/cases/${id}`);
      setSelectedCase(detail);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleCreateCase(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiFetch('/cases', {
        method: 'POST',
        body: JSON.stringify({
          countryId: newCase.countryId,
          caseType: newCase.caseType,
          title: newCase.title,
          summary: newCase.summary,
          urgencyLevel: newCase.urgencyLevel,
          ...(newCase.caseType === 'TRAFFIC_FRSC'
            ? {
                trafficIncident: {
                  agencyName: newCase.agencyName,
                  actionTaken: newCase.actionTaken,
                },
              }
            : {}),
        }),
      });
      setNotice(
        `Case ${res.caseReference} created! Save your ONE-TIME RECOVERY CODE: ${res.oneTimeRecoveryCode}`,
      );
      setNewCase((p) => ({ ...p, title: '', summary: '' }));
      const list = await apiFetch('/cases');
      setCases(list);
      openCase(res.id);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCase || !msgText.trim()) return;
    try {
      await apiFetch(`/cases/${selectedCase.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ bodyText: msgText }),
      });
      setMsgText('');
      openCase(selectedCase.id);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleUploadEvidence(file: File) {
    if (!selectedCase) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('description', 'Uploaded from local workspace');
    try {
      await apiFetch(`/cases/${selectedCase.id}/documents`, { method: 'POST', body: fd });
      setNotice('Evidence encrypted with AES-256-GCM and stored in private vault.');
      openCase(selectedCase.id);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleDownloadDoc(docId: string) {
    if (!selectedCase) return;
    try {
      const res = await apiFetch(`/cases/${selectedCase.id}/documents/${docId}/link`);
      window.open(res.downloadUrl, '_blank');
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleRecordConsent() {
    if (!selectedCase) return;
    try {
      await apiFetch(`/cases/${selectedCase.id}/consents`, {
        method: 'POST',
        body: JSON.stringify({
          consentType: 'LAWYER_REFERRAL_SHARING',
          granted: true,
          scopeText: 'Client consents to sharing case summary with a verified matched lawyer.',
        }),
      });
      setNotice('Referral sharing consent recorded.');
      openCase(selectedCase.id);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleEscalateCase() {
    if (!selectedCase) return;
    try {
      const res = await apiFetch(`/cases/${selectedCase.id}/escalate`, {
        method: 'POST',
        body: JSON.stringify({
          riskCategory: 'DISTRESS',
          severity: 'HIGH',
          reason: 'User requested immediate human safeguarding and legal officer review.',
        }),
      });
      setNotice(`Escalated to human support (${res.ticket.ticketNumber}). ${res.confidentialityNotice}`);
      openCase(selectedCase.id);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleAiAssist(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/ai/assist', {
        method: 'POST',
        body: JSON.stringify({
          prompt: aiPrompt,
          countryId: newCase.countryId || undefined,
          mode: 'CITIZEN_ASSIST',
        }),
      });
      setAiResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleRightsPowers(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/ai/rights-powers', {
        method: 'POST',
        body: JSON.stringify({
          countryId: newCase.countryId || undefined,
          institutionShortName: rpInstitution,
          actionTaken: rpAction,
          location: rpLocation,
        }),
      });
      setRpResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleSubmitSource(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const created = await apiFetch('/legal-sources', {
        method: 'POST',
        body: JSON.stringify({
          countryId: newSource.countryId,
          jurisdictionLabel: newSource.jurisdictionLabel,
          title: newSource.title,
          shortCitation: newSource.shortCitation,
          instrumentType: newSource.instrumentType,
          issuingAuthority: newSource.issuingAuthority,
          highImpact: newSource.highImpact,
          isTestData: true,
          sections: [{ sectionNumber: newSource.sectionNumber, bodyText: newSource.bodyText }],
        }),
      });
      setNotice(`Legal source submitted (${created.status}). Awaiting independent review.`);
      setNewSource((p) => ({ ...p, title: '', bodyText: '' }));
      apiFetch('/dashboards/legal-ops').then(setLegalOps).catch(() => {});
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleReviewSource(sourceId: string, reviewStage: string, decision: string) {
    setError('');
    setNotice('');
    try {
      const res = await apiFetch(`/legal-sources/${sourceId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          reviewStage,
          decision,
          checklist: { officialSourceChecked: true, commencementChecked: true, repealChecked: true },
          notes: `${reviewStage} -> ${decision} via workspace`,
        }),
      });
      setNotice(`Source review recorded. New status: ${res.source.status}`);
      apiFetch('/dashboards/legal-ops').then(setLegalOps).catch(() => {});
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleRespondReferral(referralId: string, decision: 'ACCEPTED' | 'DECLINED') {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/lawyers/referrals/${referralId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision, notes: `Lawyer marked referral ${decision}.` }),
      });
      setNotice(`Referral ${decision.toLowerCase()} successfully.`);
      apiFetch('/lawyers/referrals/mine').then(setReferrals).catch(() => {});
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleVerifyLawyer(lawyerId: string, decision: 'VERIFIED' | 'REJECTED') {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/lawyers/${lawyerId}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          identityVerified: decision === 'VERIFIED',
          qualificationsVerified: decision === 'VERIFIED',
          registrationVerified: decision === 'VERIFIED',
          practisingStatusVerified: decision === 'VERIFIED',
          practiceRightsVerified: decision === 'VERIFIED',
          localPracticeAuthorised: decision === 'VERIFIED',
          decision,
          notes: `Verification decision (${decision}) via Operations Portal.`,
        }),
      });
      setNotice(`Lawyer verification updated to ${decision}.`);
      apiFetch('/dashboards/legal-ops').then(setLegalOps).catch(() => {});
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleCreateCountry(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const created = await apiFetch('/territory/countries', {
        method: 'POST',
        body: JSON.stringify({ ...newCountry, status: 'PILOT' }),
      });
      setNotice(`Country created: ${created.name} (${created.isoCode}).`);
      setNewCountry({ isoCode: '', name: '', officialName: '', phonePrefix: '', currencyCode: '' });
      apiFetch('/territory/countries?all=true').then(setCountries);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleCreateDivision(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const created = await apiFetch('/territory/divisions', {
        method: 'POST',
        body: JSON.stringify(newDivision),
      });
      setNotice(`Administrative division created: ${created.displayName}`);
      setNewDivision((p) => ({ ...p, displayName: '' }));
      apiFetch(`/territory/countries/${newDivision.countryId}/divisions`).then(setDivisions);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleEnableMfa(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiFetch('/auth/mfa/enable', {
        method: 'POST',
        body: JSON.stringify({ totpCode: mfaCode }),
      });
      setNotice('TOTP Multi-Factor Authentication enabled on your account.');
      setMfaSetup(null);
      setMfaCode('');
      loadInitial();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleTriggerOutboundAiCall(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setOutboundResult(null);
    setOutboundCalling(true);
    try {
      const res = await apiFetch('/voice/admin/outbound-call', {
        method: 'POST',
        body: JSON.stringify({
          phoneNumber: outboundPhone,
          mode: outboundMode,
          language: outboundLang,
        }),
      });
      setOutboundResult(res);
      setNotice(res.message || `Live AI phone call started to ${outboundPhone}.`);
    } catch (err: any) {
      setError(err.message || 'Failed to start live AI phone call.');
    } finally {
      setOutboundCalling(false);
    }
  }

  async function handleBridgeConferenceCall(e: React.FormEvent) {
    e.preventDefault();
    if (!bridgeClientPhone.trim() || !bridgeLawyerPhone.trim()) return;
    setError('');
    setNotice('');
    setBridgeResult(null);
    setBridgingConference(true);
    try {
      const backupPhones =
        bridgeLawyerPhone === '+2348069056081'
          ? ['+2348163897409']
          : bridgeLawyerPhone === '+2348163897409'
            ? ['+2348069056081']
            : [];
      const res = await apiFetch('/voice/conference/bridge', {
        method: 'POST',
        body: JSON.stringify({
          complainerPhone: bridgeClientPhone.trim(),
          lawyerPhone: bridgeLawyerPhone.trim(),
          backupLawyerPhones: backupPhones,
          caseReference: bridgeCaseRef.trim() || undefined,
        }),
      });
      setBridgeResult(res);
      setNotice(
        `Live conference bridge started (Room: ${res.conferenceRoom}). Both the client and verified lawyer phones are ringing now.`,
      );
    } catch (err: any) {
      setError(err.message || 'Failed to start live conference call bridge.');
    } finally {
      setBridgingConference(false);
    }
  }

  async function handleStartSimCall() {
    setError('');
    try {
      const res = await apiFetch('/voice/simulate/start', {
        method: 'POST',
        body: JSON.stringify({
          callerLabel: me?.email || 'local-tester',
          preferredLanguage: 'en',
          countryId: newCase.countryId || undefined,
        }),
      });
      setSimSession(res);
      setSimReply(null);
      setSimTranscript([]);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleSimTurn(e?: React.FormEvent, digit?: string) {
    if (e) e.preventDefault();
    if (!simSession?.session?.internalSessionId) return;
    if (!digit && !simUtterance.trim()) return;
    const spokenText = simUtterance;
    try {
      const res = await apiFetch(`/voice/simulate/${simSession.session.internalSessionId}/turn`, {
        method: 'POST',
        body: JSON.stringify({ utterance: spokenText, ...(digit ? { digit } : {}) }),
      });
      setSimReply(res);
      setSimTranscript((prev) => [
        ...prev,
        {
          speaker: 'CALLER',
          messageId: res.callerMessageId,
          text: digit ? `[Key ${digit}] ${spokenText}`.trim() : spokenText,
        },
        {
          speaker: 'ASSISTANT',
          messageId: res.assistantMessageId,
          text: res.aiResponse?.explanation || '',
        },
      ]);
      setSimUtterance('');
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleDownloadCallRecord(sessionId: string) {
    setError('');
    try {
      const data = await apiFetch(`/voice/sessions/${sessionId}/record`);
      const blob = new Blob([JSON.stringify(data.record, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = data.fileName || `CallRecord_${sessionId}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Decrypted Call Record File downloaded (${data.fileName || sessionId}).`);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function loadCallRecords() {
    setLoadingCallRecords(true);
    setError('');
    try {
      const rows = await apiFetch('/voice/sessions');
      setCallRecords(Array.isArray(rows) ? rows : []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingCallRecords(false);
    }
  }

  async function handleMarkCallResolved(sessionId: string) {
    setError('');
    try {
      const notes =
        typeof window !== 'undefined'
          ? window.prompt('Enter resolution summary / action taken for official reference:', 'Complaint resolved and legal guidance / referral completed.')
          : 'Complaint resolved.';
      if (notes === null) return;
      await apiFetch(`/voice/sessions/${sessionId}/resolution`, {
        method: 'PATCH',
        body: JSON.stringify({
          resolutionStatus: 'RESOLVED',
          actionTaken: 'RESOLVED_BY_OFFICER',
          resolutionNotes: notes,
        }),
      });
      setNotice(`Call ${sessionId} marked RESOLVED and saved for permanent reference.`);
      await loadCallRecords();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleExportImpactCsv() {
    setError('');
    try {
      const sess = getSession();
      const res = await fetch(`${API_BASE}/voice/impact-export.csv`, {
        headers: sess?.accessToken ? { Authorization: `Bearer ${sess.accessToken}` } : {},
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const csv = await res.text();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'JusticeLine_Africa_UNICEF_Impact_Report.csv';
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Anonymised UNICEF & Government Impact CSV exported (Zero PII).');
    } catch (err: any) {
      setError(err.message || 'CSV export failed.');
    }
  }

  async function handleToggleLawyerAvailability() {
    setTogglingAvail(true);
    setError('');
    try {
      const next = !lawyerAvailableNow;
      await apiFetch('/voice/lawyers/me/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isAcceptingCases: next }),
      });
      setLawyerAvailableNow(next);
      setNotice(
        next
          ? 'You are now ONLINE and available to receive live conference calls and referrals.'
          : 'You are now marked BUSY / OFFLINE — calls will route to other available lawyers.',
      );
    } catch (err: any) {
      setError(err.message || 'Could not update availability.');
    } finally {
      setTogglingAvail(false);
    }
  }

  async function handleEndSimCall() {
    if (!simSession?.session?.internalSessionId) return;
    try {
      await apiFetch(`/voice/simulate/${simSession.session.internalSessionId}/end`, { method: 'POST' });
      setNotice(`Simulated call ${simSession.session.internalSessionId} ended cleanly.`);
      setSimSession(null);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleTranslate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch('/ai/translate', {
        method: 'POST',
        body: JSON.stringify({
          entityType: 'AI_QUERY',
          entityId: `manual-${Date.now()}`,
          ...translateForm,
        }),
      });
      setTranslateResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleMatchLawyers(caseId: string) {
    setError('');
    try {
      const res = await apiFetch(`/lawyers/match/${caseId}`);
      setMatchResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleCreateReferral(
    caseId: string,
    lawyerId: string,
    matchLevel: 'LOCAL' | 'STATE' | 'COUNTRY' | 'INTERNATIONAL',
  ) {
    setError('');
    setNotice('');
    try {
      const res = await apiFetch('/lawyers/referrals', {
        method: 'POST',
        body: JSON.stringify({
          caseId,
          lawyerId,
          matchLevel,
          serviceType: 'VOLUNTEER',
          feeDisclosureText: 'Referral fee/pro-bono terms disclosed prior to lawyer acceptance.',
        }),
      });
      setNotice(`Referral created (${res.status}). Awaiting lawyer conflict check & acceptance.`);
      apiFetch('/lawyers/referrals/mine').then(setReferrals).catch(() => {});
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleLawyerApply(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await apiFetch('/lawyers/apply', {
        method: 'POST',
        body: JSON.stringify({
          ...lawyerApp,
          countryId: newCase.countryId,
          yearsOfExperience: Number(lawyerApp.yearsOfExperience),
          specialisations: ['Fundamental Human Rights', 'General Practice'],
          languages: ['en'],
          serviceTypes: [{ serviceType: 'VOLUNTEER', feeDetails: lawyerApp.feeStructureNotes }],
        }),
      });
      setNotice(`Lawyer application submitted! Assigned ID: ${res.lawyerCode} (Status: ${res.verificationStatus}).`);
      loadInitial();
    } catch (err: any) {
      setError(err.message);
    }
  }

  if (!me) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center text-sm text-slate-500">
        Loading your JusticeLine Africa workspace...
      </div>
    );
  }

  const roles: string[] = me.roles || [];
  const isMasterAdmin =
    roles.includes('GLOBAL_SUPER_ADMIN') || roles.includes('TECHNICAL_ADMIN');
  const isTerritoryAdmin =
    isMasterAdmin ||
    roles.some((r) => ['COUNTRY_ADMIN', 'STATE_ADMIN', 'LGA_ADMIN', 'CITY_COORDINATOR'].includes(r));
  const portal = getPortalMeta(roles);
  const initials = (me.fullName || 'JL')
    .split(' ')
    .slice(0, 2)
    .map((s: string) => s[0]?.toUpperCase() || '')
    .join('');

  const navGroups: Array<{
    heading: string;
    items: Array<{ key: NavKey; label: string; icon: any; badge?: number | string }>;
  }> = [
    {
      heading: 'Workspace',
      items: [
        { key: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
        { key: 'intake', label: 'Guided Intake Wizard', icon: Wand2 },
      ],
    },
    ...(isMasterAdmin
      ? [
          {
            heading: 'Master Administration',
            items: [
              { key: 'master_apis' as NavKey, label: 'API Keys & Integrations', icon: KeyRound, badge: '6' },
              { key: 'master_settings' as NavKey, label: 'Platform Settings', icon: Sliders, badge: '24' },
            ],
          },
        ]
      : []),
    {
      heading: 'Legal & Case Services',
      items: [
        { key: 'cases', label: 'Cases & Messaging', icon: Briefcase, badge: cases.length || undefined },
        { key: 'child_protection', label: 'Child Protection', icon: HeartHandshake },
        { key: 'ai', label: 'AI & Rights Powers', icon: Sparkles },
        {
          key: 'legal',
          label: 'Legal Sources & Review',
          icon: BookOpen,
          badge: legalOps?.pendingSources?.length || undefined,
        },
        {
          key: 'lawyers',
          label: 'Lawyers & Referrals',
          icon: Users,
          badge: referrals.length || legalOps?.pendingLawyers?.length || undefined,
        },
        {
          key: 'feedback_quality',
          label: 'Feedback, Reviews & Import',
          icon: Star,
        },
      ],
    },
    {
      heading: 'Operations & Security',
      items: [
        ...(isTerritoryAdmin
          ? [
              { key: 'admin_mgmt' as NavKey, label: 'Orgs, Onboarding & Users', icon: Building2 },
              { key: 'territory' as NavKey, label: 'Territory & Hierarchy', icon: Globe2 },
            ]
          : []),
        { key: 'voice', label: 'Voice Call Simulator', icon: PhoneCall },
        { key: 'security', label: 'Security, MFA & Audit', icon: Lock },
      ],
    },
  ];

  const activeTitle =
    navGroups.flatMap((g) => g.items).find((i) => i.key === nav)?.label || 'Dashboard Overview';

  const SidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      {/* Portal Brand */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${portal.accent} text-white shadow-sm`}>
            <Scale className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-white">{portal.title}</div>
            <div className="truncate text-[11px] font-medium text-emerald-400">{portal.tier}</div>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 [scrollbar-width:thin] [scrollbar-color:#334155_transparent]">
        {navGroups.map((group) => (
          <div key={group.heading}>
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {group.heading}
            </div>
            <div className="mt-1.5 space-y-1">
              {group.items.map((item) => {
                const active = nav === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setNav(item.key);
                      setSidebarOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                      active
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <item.icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Profile Footer */}
      <div className="border-t border-slate-800/80 bg-slate-950/60 p-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white ring-2 ring-brand-500/30">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-white">{me.fullName}</div>
            <div className="truncate text-[10px] text-slate-400">{roles[0]}</div>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Link
            href="/login"
            className="flex-1 rounded-lg border border-slate-700 py-1.5 text-center text-[11px] font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Switch Account
          </Link>
          <button
            onClick={() => {
              clearSession();
              window.location.href = '/login';
            }}
            title="Sign Out"
            aria-label="Sign Out"
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:bg-red-600 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  return (
    <div className="flex min-h-[calc(100vh-64px)] w-full bg-slate-50">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-950 lg:block xl:w-72">
        <div className="sticky top-16 h-[calc(100vh-64px)]">{SidebarContent}</div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="h-full w-72 max-w-[85vw] bg-slate-950 shadow-2xl">{SidebarContent}</div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="flex-1 bg-slate-950/60 backdrop-blur-xs"
            aria-label="Close sidebar"
          />
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Internal Dashboard Header */}
        <div className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3.5 shadow-2xs backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Toggle sidebar"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  {activeTitle}
                </h1>
                <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600 sm:inline-block">
                  {portal.title}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                <span>Signed in as {me.fullName}</span>
                {me.territories?.[0] && (
                  <span>
                    · Scope: {me.territories[0].countryName}
                    {me.territories[0].divisionName ? ` / ${me.territories[0].divisionName}` : ' (Country-wide)'}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {isMasterAdmin && nav !== 'master_apis' && (
              <button
                onClick={() => setNav('master_apis')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-800"
              >
                <KeyRound className="h-3.5 w-3.5" />
                APIs &amp; Keys
              </button>
            )}
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {isLocalHost ? 'Local Server Active' : 'Production API Live'}
            </span>
          </div>
        </div>

        {/* Page Body */}
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
          {error && (
            <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              {notice}
            </div>
          )}

          {/* ==================== OVERVIEW ==================== */}
          {nav === 'overview' && (
            <div className="space-y-6">
              {/* Role Welcome Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="inline-block rounded-full bg-brand-50 px-3 py-1 text-[11px] font-bold text-brand-800 ring-1 ring-brand-200/70">
                      {roles.join(' · ')}
                    </span>
                    <h2 className="mt-3 text-xl font-extrabold tracking-tight text-slate-900">
                      Welcome, {me.fullName}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      All metrics and records below are loaded live from PostgreSQL. Use the left
                      sidebar to navigate your authorised modules.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isMasterAdmin && (
                      <>
                        <button
                          onClick={() => setNav('master_apis')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-800"
                        >
                          <KeyRound className="h-4 w-4" /> Manage API Keys
                        </button>
                        <button
                          onClick={() => setNav('master_settings')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                        >
                          <Sliders className="h-4 w-4" /> Platform Settings
                        </button>
                      </>
                    )}
                    {!isMasterAdmin && (
                      <button
                        onClick={() => setNav('cases')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-800"
                      >
                        <Briefcase className="h-4 w-4" /> Open Cases
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Live Metrics Grid */}
              {dashData?.metrics ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {Object.entries(dashData.metrics).map(([k, v]) => (
                    <div key={k} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        {k.replace(/([A-Z])/g, ' $1')}
                      </div>
                      <div className="mt-2 text-2xl font-extrabold text-slate-900">{String(v)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="text-[11px] font-semibold uppercase text-slate-500">Accessible Cases</div>
                    <div className="mt-2 text-2xl font-extrabold text-slate-900">{cases.length}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="text-[11px] font-semibold uppercase text-slate-500">Active Referrals</div>
                    <div className="mt-2 text-2xl font-extrabold text-slate-900">{referrals.length}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="text-[11px] font-semibold uppercase text-slate-500">MFA Protection</div>
                    <div className="mt-2 text-2xl font-extrabold text-slate-900">
                      {me.mfaEnabled ? 'Active' : 'Setup Ready'}
                    </div>
                  </div>
                </div>
              )}

              {/* Quick Navigation Cards */}
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  ...(isMasterAdmin
                    ? [
                        {
                          title: 'Manual API Configuration',
                          desc: 'Configure Groq AI, Twilio Voice, S3 Storage, Translation, SMTP Email, and SMS Gateway.',
                          target: 'master_apis' as NavKey,
                        },
                        {
                          title: '24 Platform Settings',
                          desc: 'Control security policies, dual legal approval, safeguarding rules, and voice concurrency.',
                          target: 'master_settings' as NavKey,
                        },
                      ]
                    : []),
                  {
                    title: 'Cases & Encrypted Evidence',
                    desc: 'Create protected cases, upload AES-256-GCM encrypted files, and message support or lawyers.',
                    target: 'cases' as NavKey,
                  },
                  {
                    title: 'AI & Agency Powers',
                    desc: 'Query the grounded AI legal assistant or run the 7-point FRSC/Police authority analyser.',
                    target: 'ai' as NavKey,
                  },
                  {
                    title: 'Legal Sources & Verification',
                    desc: 'Submit legal instruments and execute independent review & high-impact dual approval.',
                    target: 'legal' as NavKey,
                  },
                ]
                  .slice(0, 6)
                  .map((card) => (
                    <button
                      key={card.title}
                      onClick={() => setNav(card.target)}
                      className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-brand-600 hover:shadow-md"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-900 group-hover:text-brand-700">
                          {card.title}
                        </h3>
                        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-brand-700" />
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{card.desc}</p>
                    </button>
                  ))}
              </div>

              {/* Global Super Admin Live Command Monitor (Calls, Complainer Profiles, Lawyer Connections, Post-Call SMS & Audit Feed) */}
              {isMasterAdmin && (
                <div className="space-y-4 rounded-2xl border border-brand-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                        GLOBAL SUPER ADMIN LIVE COMMAND CENTER
                      </span>
                      <h3 className="mt-1.5 text-base font-extrabold text-slate-900">
                        Real-Time Calls, Complainer Files, Lawyer Bridges, Post-Call SMS &amp; System Activity
                      </h3>
                      <p className="text-xs text-slate-600">
                        100% live records from Neon Postgres — trace every caller by phone number, name, or reference ID, monitor emotional triage, verify post-call SMS delivery, and resolve cases.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {roles.includes('LAWYER') && (
                        <button
                          type="button"
                          disabled={togglingAvail}
                          onClick={handleToggleLawyerAvailability}
                          className={`rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-sm ${
                            lawyerAvailableNow
                              ? 'bg-emerald-700 hover:bg-emerald-800'
                              : 'bg-slate-600 hover:bg-slate-700'
                          }`}
                        >
                          {togglingAvail
                            ? 'Updating...'
                            : lawyerAvailableNow
                              ? '● Lawyer Status: Available Now'
                              : '○ Lawyer Status: Busy / Offline'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleExportImpactCsv}
                        className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                      >
                        Export UNICEF Impact CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => loadInitial()}
                        className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-800"
                      >
                        Refresh Live Activity
                      </button>
                    </div>
                  </div>

                  {/* Child-Protection 15-Minute SLA Watchdog Banner */}
                  {slaAlerts?.overdueCount > 0 && (
                    <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-950">
                      <div className="font-extrabold text-rose-900">
                        URGENT CHILD-PROTECTION SLA WATCHDOG: {slaAlerts.overdueCount} urgent/trauma call(s) open &gt; 15 minutes without resolution!
                      </div>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {(slaAlerts.alerts || []).slice(0, 5).map((a: any) => (
                          <span
                            key={a.internalSessionId}
                            className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-900"
                          >
                            {a.referenceNumber} ({a.emotionalState} · {a.minutesOpen}m open · {a.assignedLawyer})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Live Global Command Counters */}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] font-semibold text-slate-500">Live Calls Recorded</div>
                      <div className="mt-1 text-xl font-extrabold text-slate-900">{callRecords.length}</div>
                    </div>
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                      <div className="text-[11px] font-semibold text-rose-700">Crying / Trauma Alerts</div>
                      <div className="mt-1 text-xl font-extrabold text-rose-900">
                        {
                          callRecords.filter((r: any) =>
                            ['CRYING_OR_PANIC', 'URGENT_TRAUMA'].includes(r.summaryRecord?.emotionalState),
                          ).length
                        }
                      </div>
                    </div>
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
                      <div className="text-[11px] font-semibold text-indigo-700">Lawyer Bridges / Escalations</div>
                      <div className="mt-1 text-xl font-extrabold text-indigo-900">
                        {callRecords.filter((r: any) => Boolean(r.summaryRecord?.assignedLawyer)).length}
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                      <div className="text-[11px] font-semibold text-emerald-700">Post-Call SMS Delivered</div>
                      <div className="mt-1 text-xl font-extrabold text-emerald-900">
                        {callRecords.filter((r: any) => Boolean(r.summaryRecord?.postCallSms?.sent)).length}
                      </div>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                      <div className="text-[11px] font-semibold text-amber-800">Audit Events Logged</div>
                      <div className="mt-1 text-xl font-extrabold text-amber-950">{auditLogs.length}</div>
                    </div>
                  </div>

                  {/* Live Calls + Live Audit Split View */}
                  <div className="grid gap-4 lg:grid-cols-3">
                    <div className="space-y-2.5 lg:col-span-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                          Recent Live Calls &amp; Complainer Files ({callRecords.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => setNav('voice')}
                          className="text-xs font-bold text-brand-700 hover:underline"
                        >
                          Open Voice &amp; Conference Bridge →
                        </button>
                      </div>
                      <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                        {callRecords.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                            No recorded calls yet. Incoming calls on +234 201 350 2001 or Vonage appear here automatically.
                          </div>
                        ) : (
                          callRecords.slice(0, 12).map((rec: any) => {
                            const sr = rec.summaryRecord || {};
                            const prof = sr.callerProfile || {};
                            const emo = sr.emotionalState || 'CALM';
                            const resStatus = sr.resolutionStatus || 'OPEN';
                            return (
                              <div
                                key={rec.id}
                                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-extrabold text-slate-900">
                                      {sr.referenceNumber || rec.internalSessionId}
                                    </span>
                                    {prof.fullName && (
                                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold text-brand-900">
                                        {prof.fullName}
                                        {prof.state ? ` (${prof.state})` : ''}
                                      </span>
                                    )}
                                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-800">
                                      {sr.callerPhoneNumber || 'Protected'}
                                    </span>
                                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                                      {String(sr.preferredLanguage || 'en').toUpperCase()}
                                    </span>
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                        emo === 'URGENT_TRAUMA' || emo === 'CRYING_OR_PANIC'
                                          ? 'bg-rose-100 text-rose-800'
                                          : emo === 'DISTRESSED'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-emerald-100 text-emerald-800'
                                      }`}
                                    >
                                      {emo}
                                    </span>
                                    {sr.postCallSms?.sent && (
                                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                        SMS Sent ({sr.postCallSms.provider})
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                        resStatus === 'RESOLVED' || resStatus === 'CLOSED'
                                          ? 'bg-emerald-700 text-white'
                                          : 'bg-amber-600 text-white'
                                      }`}
                                    >
                                      {resStatus}
                                    </span>
                                    {resStatus !== 'RESOLVED' && resStatus !== 'CLOSED' && (
                                      <button
                                        type="button"
                                        onClick={() => handleMarkCallResolved(rec.internalSessionId)}
                                        className="rounded-lg bg-emerald-700 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-800"
                                      >
                                        Resolve
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadCallRecord(rec.internalSessionId)}
                                      className="rounded-lg bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-slate-800"
                                    >
                                      JSON
                                    </button>
                                  </div>
                                </div>
                                {sr.assignedLawyer?.fullLegalName && (
                                  <p className="mt-1.5 text-[11px] font-semibold text-indigo-900">
                                    Assigned Lawyer: {sr.assignedLawyer.fullLegalName} ({sr.assignedLawyer.tier}) · Room:{' '}
                                    <code>{sr.assignedLawyer.conferenceRoom}</code>
                                  </p>
                                )}
                                <p className="mt-1 text-[11px] text-slate-700">
                                  <strong>Action:</strong> {sr.actionTaken || 'LOGGED'} ·{' '}
                                  <strong>Summary:</strong> {sr.callSummary || 'Recorded'}
                                </p>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                        Live System Audit Trail ({auditLogs.length})
                      </h4>
                      <div className="max-h-96 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                        {auditLogs.slice(0, 20).map((log: any) => (
                          <div key={log.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-slate-900">{log.action}</span>
                              <span
                                className={
                                  log.outcome === 'DENIED'
                                    ? 'font-bold text-red-700'
                                    : 'font-semibold text-emerald-700'
                                }
                              >
                                {log.outcome || 'OK'}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              {log.resourceType} · {log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== GUIDED INTAKE WIZARD ==================== */}
          {nav === 'intake' && (
            <GuidedIntakeWizard countries={countries} onCompleted={() => loadInitial()} />
          )}

          {/* ==================== MASTER ADMIN APIS & SETTINGS ==================== */}
          {nav === 'master_apis' && <MasterAdminSettingsPanel mode="apis" />}
          {nav === 'master_settings' && <MasterAdminSettingsPanel mode="settings" />}

          {/* ==================== FULL ADMIN MANAGEMENT (ORGS, ONBOARDING, USERS, CSV) ==================== */}
          {nav === 'admin_mgmt' && (
            <AdminManagementPanel countries={countries} roles={roles} />
          )}

          {/* ==================== FEEDBACK, REVIEWS, COMPLAINTS & STATUTE IMPORTER ==================== */}
          {nav === 'feedback_quality' && <FeedbackAndQualityPanel countries={countries} />}

          {/* ==================== CHILD PROTECTION & SAFE REFERRAL ==================== */}
          {nav === 'child_protection' && (
            <ChildProtectionPanel countries={countries} roles={roles} />
          )}

          {/* ==================== CASES & MESSAGING ==================== */}
          {nav === 'cases' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-900">Open New Protected Case</h2>
                  <form onSubmit={handleCreateCase} className="mt-3 space-y-2.5 text-xs">
                    <select
                      value={newCase.countryId}
                      onChange={(e) => setNewCase({ ...newCase, countryId: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    >
                      {countries.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <select
                      value={newCase.caseType}
                      onChange={(e) => setNewCase({ ...newCase, caseType: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    >
                      <option value="TRAFFIC_FRSC">Traffic / FRSC Incident</option>
                      <option value="POLICE_DETENTION">Police Detention (Serious)</option>
                      <option value="RIGHTS_VIOLATION">Fundamental Rights Violation</option>
                      <option value="PROPERTY">Property / Tenancy</option>
                      <option value="LABOUR">Employment / Labour</option>
                      <option value="GENERAL">General Legal Inquiry</option>
                    </select>
                    <input
                      required
                      placeholder="Case title"
                      value={newCase.title}
                      onChange={(e) => setNewCase({ ...newCase, title: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <textarea
                      required
                      rows={3}
                      placeholder="Describe facts, dates, location, and agency involved..."
                      value={newCase.summary}
                      onChange={(e) => setNewCase({ ...newCase, summary: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 p-3"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-brand-700 py-2.5 font-semibold text-white hover:bg-brand-800"
                    >
                      Create Case
                    </button>
                  </form>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-900">Your Accessible Cases ({cases.length})</h2>
                  <div className="mt-3 max-h-96 space-y-2 overflow-y-auto">
                    {cases.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => openCase(c.id)}
                        className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                          selectedCase?.id === c.id
                            ? 'border-brand-700 bg-brand-50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-bold text-slate-900">{c.caseReference}</div>
                        <div className="truncate text-slate-700">{c.title}</div>
                        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                          <span>{c.status}</span>
                          <span className="font-semibold">{c.urgencyLevel}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
                {!selectedCase ? (
                  <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                    Select a case on the left to view evidence, consents, and protected messaging.
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                      <div>
                        <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">
                          {selectedCase.caseReference}
                        </span>
                        <h3 className="mt-2 text-lg font-bold text-slate-900">{selectedCase.title}</h3>
                        <p className="mt-1 text-xs text-slate-600">{selectedCase.summary}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={handleRecordConsent}
                          className="rounded-xl border border-brand-700 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                        >
                          Grant Referral Consent
                        </button>
                        <button
                          onClick={handleEscalateCase}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" /> Escalate to Human
                        </button>
                        <button
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5" /> Print Summary
                        </button>
                      </div>
                    </div>

                    {/* Encrypted Evidence */}
                    <div>
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          AES-256-GCM Encrypted Evidence ({selectedCase.documents?.length || 0})
                        </h4>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                          <Upload className="h-3.5 w-3.5" /> Upload File
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadEvidence(f);
                            }}
                          />
                        </label>
                      </div>
                      <div className="mt-2 space-y-2">
                        {selectedCase.documents?.map((d: any) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                          >
                            <span className="font-medium text-slate-800">
                              {d.originalFileName} ·{' '}
                              <span className="text-emerald-700">{d.malwareScanStatus}</span>
                            </span>
                            <button
                              onClick={() => handleDownloadDoc(d.id)}
                              className="font-semibold text-brand-700 hover:underline"
                            >
                              Expiring Link
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Protected Messages */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Protected Case Messaging
                      </h4>
                      <div className="mt-2 max-h-64 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3.5">
                        {selectedCase.messages?.map((m: any) => (
                          <div key={m.id} className="rounded-xl bg-white p-3 text-xs shadow-sm">
                            <div className="font-bold text-slate-900">
                              {m.sender?.profile?.fullName || 'Participant'}{' '}
                              <span className="font-normal text-slate-400">· {m.channelType}</span>
                            </div>
                            <p className="mt-1 text-slate-700">{m.bodyText}</p>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
                        <input
                          value={msgText}
                          onChange={(e) => setMsgText(e.target.value)}
                          placeholder="Write a protected case message..."
                          className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white"
                        >
                          <Send className="h-3.5 w-3.5" /> Send
                        </button>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== AI & RIGHTS POWERS ==================== */}
          {nav === 'ai' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  AI Legal Information Assistant (Groq-Grounded)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Searches verified local legal sources first. Configure Groq API key in Master Admin
                  → API Keys &amp; Integrations for live LLM completions.
                </p>
                <form onSubmit={handleAiAssist} className="mt-4 space-y-3">
                  <textarea
                    required
                    rows={4}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Ask a legal question (e.g., What are my rights during a police arrest or FRSC traffic stop in Katsina State?)..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      className="rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-800"
                    >
                      Ask Grounded Assistant
                    </button>
                    <VoiceMicButton
                      label="Speak Question"
                      onTranscript={(spoken) =>
                        setAiPrompt((prev) => (prev ? `${prev} ${spoken}` : spoken))
                      }
                    />
                  </div>
                </form>
                {aiResult && (
                  <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">Status: {aiResult.providerStatus}</span>
                      <div className="flex items-center gap-2">
                        <ReadAloudButton text={aiResult.explanation} label="Listen" />
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                          Urgency: {aiResult.urgencyAssessment}
                        </span>
                      </div>
                    </div>
                    <p className="leading-relaxed text-slate-700">{aiResult.explanation}</p>
                    <p className="text-[11px] text-amber-800">
                      <strong>Uncertainty:</strong> {aiResult.uncertainty}
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  7-Point Government Agency Power &amp; FRSC Analyser
                </h2>
                <form onSubmit={handleRightsPowers} className="mt-4 space-y-3 text-xs">
                  <input
                    value={rpInstitution}
                    onChange={(e) => setRpInstitution(e.target.value)}
                    placeholder="Agency (FRSC, NPF, NIS)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  <input
                    value={rpAction}
                    onChange={(e) => setRpAction(e.target.value)}
                    placeholder="Action taken by officer"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  <input
                    value={rpLocation}
                    onChange={(e) => setRpLocation(e.target.value)}
                    placeholder="Location / State"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-brand-700 px-4 py-2.5 font-semibold text-white hover:bg-brand-800"
                  >
                    Analyse Lawful Authority
                  </button>
                </form>
                {rpResult && (
                  <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                    <div><strong>Institution:</strong> {rpResult.analysisFramework.institutionalIdentity}</div>
                    <div><strong>Mandate:</strong> {rpResult.analysisFramework.legalMandate}</div>
                    <div><strong>Limits:</strong> {rpResult.analysisFramework.legalConditions}</div>
                    <div><strong>Safeguards:</strong> {rpResult.analysisFramework.proceduresAndSafeguards}</div>
                  </div>
                )}
              </div>

              {/* Real English-Centred Legal Translation Tool */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
                <h2 className="text-sm font-bold text-slate-900">
                  English-Centred Legal Translation (Live API)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Translates Hausa, Yoruba, Igbo, French, and English via English pivot while
                  preserving dates, monetary amounts, and JusticeLine references. Uses live Groq API
                  when configured in Master Admin.
                </p>
                <form onSubmit={handleTranslate} className="mt-4 space-y-3 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={translateForm.sourceLanguage}
                      onChange={(e) => setTranslateForm({ ...translateForm, sourceLanguage: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    >
                      <option value="ha">Source: Hausa</option>
                      <option value="yo">Source: Yoruba</option>
                      <option value="ig">Source: Igbo</option>
                      <option value="fr">Source: French</option>
                      <option value="en">Source: English</option>
                    </select>
                    <select
                      value={translateForm.targetLanguage}
                      onChange={(e) => setTranslateForm({ ...translateForm, targetLanguage: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    >
                      <option value="en">Target: English</option>
                      <option value="ha">Target: Hausa</option>
                      <option value="yo">Target: Yoruba</option>
                      <option value="ig">Target: Igbo</option>
                      <option value="fr">Target: French</option>
                    </select>
                  </div>
                  <textarea
                    required
                    rows={3}
                    value={translateForm.text}
                    onChange={(e) => setTranslateForm({ ...translateForm, text: e.target.value })}
                    placeholder="Enter text to translate..."
                    className="w-full rounded-xl border border-slate-300 p-3"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-brand-700 px-4 py-2.5 font-semibold text-white hover:bg-brand-800"
                  >
                    Translate Text
                  </button>
                </form>
                {translateResult && (
                  <div className="mt-4 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                    <div className="font-bold text-slate-900">
                      Provider Status: {translateResult.providerStatus}
                    </div>
                    <p className="text-slate-800">{translateResult.translatedText}</p>
                    <p className="text-[11px] text-amber-800">{translateResult.disclaimer}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== LEGAL SOURCES & REVIEW ==================== */}
          {nav === 'legal' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">Submit Legal Source for Verification</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Submissions never auto-publish. High-impact statutes require dual independent review.
                </p>
                <form onSubmit={handleSubmitSource} className="mt-4 space-y-3 text-xs">
                  <input
                    required
                    placeholder="Instrument title"
                    value={newSource.title}
                    onChange={(e) => setNewSource({ ...newSource, title: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="Short citation"
                      value={newSource.shortCitation}
                      onChange={(e) => setNewSource({ ...newSource, shortCitation: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <select
                      value={newSource.instrumentType}
                      onChange={(e) => setNewSource({ ...newSource, instrumentType: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    >
                      <option value="CONSTITUTION">Constitution</option>
                      <option value="ACT">Act</option>
                      <option value="STATE_LAW">State Law</option>
                      <option value="REGULATION">Regulation</option>
                    </select>
                  </div>
                  <textarea
                    required
                    rows={3}
                    placeholder="Exact statutory section text..."
                    value={newSource.bodyText}
                    onChange={(e) => setNewSource({ ...newSource, bodyText: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 p-3"
                  />
                  <label className="flex items-center gap-2 font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={newSource.highImpact}
                      onChange={(e) => setNewSource({ ...newSource, highImpact: e.target.checked })}
                    />
                    High-Impact Source (enforce dual independent approval)
                  </label>
                  <button
                    type="submit"
                    className="rounded-xl bg-brand-700 px-4 py-2.5 font-semibold text-white hover:bg-brand-800"
                  >
                    Submit to Review Queue
                  </button>
                </form>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  Verification Queue ({legalOps?.pendingSources?.length || 0})
                </h2>
                <div className="mt-4 space-y-3">
                  {legalOps?.pendingSources?.map((s: any) => (
                    <div key={s.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                      <div className="font-bold text-slate-900">{s.title}</div>
                      <div className="mt-0.5 text-slate-500">
                        Status: <strong>{s.status}</strong> · High Impact: {s.highImpact ? 'Yes' : 'No'}
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <button
                          onClick={() => handleReviewSource(s.id, 'RESEARCH_REVIEW', 'APPROVED')}
                          className="rounded-lg bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Research Approve
                        </button>
                        <button
                          onClick={() => handleReviewSource(s.id, 'INDEPENDENT_APPROVAL', 'APPROVED')}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white"
                        >
                          Independent Approve
                        </button>
                        {s.status === 'AWAITING_SECOND_APPROVAL' && (
                          <button
                            onClick={() => handleReviewSource(s.id, 'SECOND_APPROVAL', 'APPROVED')}
                            className="rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            2nd Dual Approve
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== LAWYERS & REFERRALS ==================== */}
          {nav === 'lawyers' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">Referrals ({referrals.length})</h2>
                <div className="mt-4 space-y-3 text-xs">
                  {referrals.length === 0 ? (
                    <p className="text-slate-500">No active referrals yet.</p>
                  ) : (
                    referrals.map((r) => (
                      <div key={r.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="font-bold text-slate-900">
                          {r.clientCase?.caseReference || r.lawyer?.fullLegalName}
                        </div>
                        <div className="mt-1 text-slate-600">
                          Status: <strong>{r.status}</strong> · Tier: {r.matchLevel}
                        </div>
                        {r.status === 'PENDING_LAWYER_RESPONSE' && roles.includes('LAWYER') && (
                          <div className="mt-3 flex gap-2">
                            <button
                              onClick={() => handleRespondReferral(r.id, 'ACCEPTED')}
                              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white"
                            >
                              Accept Referral
                            </button>
                            <button
                              onClick={() => handleRespondReferral(r.id, 'DECLINED')}
                              className="rounded-lg border border-red-300 px-3 py-1.5 text-[11px] font-semibold text-red-700"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Pending Lawyer Verifications ({legalOps?.pendingLawyers?.length || 0})
                  </h2>
                  <Link href="/lawyers" className="text-xs font-semibold text-brand-700 hover:underline">
                    Public Directory →
                  </Link>
                </div>
                <div className="mt-4 space-y-3 text-xs">
                  {legalOps?.pendingLawyers?.length === 0 ? (
                    <p className="text-slate-500">No pending lawyer applications right now.</p>
                  ) : (
                    legalOps?.pendingLawyers?.map((l: any) => (
                      <div key={l.id} className="rounded-xl border border-slate-200 p-4">
                        <div className="font-bold text-slate-900">
                          {l.fullLegalName} ({l.lawyerCode})
                        </div>
                        <div className="mt-0.5 text-slate-500">
                          {l.regulatorName} · Status: {l.verificationStatus}
                        </div>
                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={() => handleVerifyLawyer(l.id, 'VERIFIED')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" /> Verify Lawyer
                          </button>
                          <button
                            onClick={() => handleVerifyLawyer(l.id, 'REJECTED')}
                            className="rounded-lg border border-red-300 px-3 py-1.5 text-[11px] font-semibold text-red-700"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Hierarchical Lawyer Matching & Consent-Based Referral Creator */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Hierarchical Lawyer Matching &amp; Consent-Based Referral (Local → State → Country → International)
                </h2>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <select
                    value={matchCaseId}
                    onChange={(e) => setMatchCaseId(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2"
                  >
                    <option value="">Select a case to match verified lawyers...</option>
                    {cases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.caseReference} — {c.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!matchCaseId}
                    onClick={() => handleMatchLawyers(matchCaseId)}
                    className="rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                  >
                    Find Matched Lawyers
                  </button>
                </div>
                {matchResult && (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {(['local', 'state', 'country', 'international'] as const).map((tier) => (
                      <div key={tier} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                        <div className="font-bold uppercase text-brand-800">
                          {tier} Tier ({matchResult.tiers?.[tier]?.length || 0})
                        </div>
                        <div className="mt-2 space-y-2">
                          {matchResult.tiers?.[tier]?.map((l: any) => (
                            <div key={l.id} className="flex items-center justify-between rounded-lg bg-white p-2.5 shadow-sm">
                              <div>
                                <div className="font-bold text-slate-900">{l.fullLegalName}</div>
                                <div className="text-[10px] text-slate-500">{l.lawyerCode}</div>
                              </div>
                              <button
                                onClick={() =>
                                  handleCreateReferral(
                                    matchCaseId,
                                    l.id,
                                    tier.toUpperCase() as any,
                                  )
                                }
                                className="rounded-lg bg-brand-700 px-2.5 py-1 text-[10px] font-semibold text-white"
                              >
                                Refer
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Lawyer Application Form (for LAWYER users without a profile yet) */}
              {roles.includes('LAWYER') && !me.lawyerProfile && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Submit Lawyer Verification Application
                  </h2>
                  <form onSubmit={handleLawyerApply} className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                    <input
                      required
                      placeholder="Full Legal Name"
                      value={lawyerApp.fullLegalName}
                      onChange={(e) => setLawyerApp({ ...lawyerApp, fullLegalName: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <input
                      required
                      placeholder="Bar / Supreme Court Registration Number"
                      value={lawyerApp.registrationNumber}
                      onChange={(e) => setLawyerApp({ ...lawyerApp, registrationNumber: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <input
                      required
                      placeholder="Regulator / Bar Association"
                      value={lawyerApp.regulatorName}
                      onChange={(e) => setLawyerApp({ ...lawyerApp, regulatorName: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Years of Experience"
                      value={lawyerApp.yearsOfExperience}
                      onChange={(e) =>
                        setLawyerApp({ ...lawyerApp, yearsOfExperience: Number(e.target.value) })
                      }
                      className="rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-brand-700 px-4 py-2.5 font-semibold text-white sm:col-span-2"
                    >
                      Submit Application for Verification
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* ==================== TERRITORY & HIERARCHY ==================== */}
          {nav === 'territory' && (
            <div className="grid gap-6 lg:grid-cols-2">
              {isMasterAdmin && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-900">
                    Add New Country (Global Super Admin)
                  </h2>
                  <form onSubmit={handleCreateCountry} className="mt-4 space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        placeholder="ISO Code (e.g. KE)"
                        value={newCountry.isoCode}
                        onChange={(e) => setNewCountry({ ...newCountry, isoCode: e.target.value })}
                        className="rounded-xl border border-slate-300 px-3 py-2"
                      />
                      <input
                        required
                        placeholder="Country Name (e.g. Kenya)"
                        value={newCountry.name}
                        onChange={(e) => setNewCountry({ ...newCountry, name: e.target.value })}
                        className="rounded-xl border border-slate-300 px-3 py-2"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        placeholder="Phone Prefix (+254)"
                        value={newCountry.phonePrefix}
                        onChange={(e) => setNewCountry({ ...newCountry, phonePrefix: e.target.value })}
                        className="rounded-xl border border-slate-300 px-3 py-2"
                      />
                      <input
                        placeholder="Currency (KES)"
                        value={newCountry.currencyCode}
                        onChange={(e) => setNewCountry({ ...newCountry, currencyCode: e.target.value })}
                        className="rounded-xl border border-slate-300 px-3 py-2"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-xl bg-brand-700 px-4 py-2.5 font-semibold text-white hover:bg-brand-800"
                    >
                      Create Country
                    </button>
                  </form>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  Add Administrative Division (Territory-Enforced)
                </h2>
                <form onSubmit={handleCreateDivision} className="mt-4 space-y-3 text-xs">
                  <select
                    value={newDivision.countryId}
                    onChange={(e) => {
                      const cid = e.target.value;
                      const cObj = countries.find((x) => x.id === cid);
                      setNewDivision({
                        ...newDivision,
                        countryId: cid,
                        levelTypeId: cObj?.levelTypes?.[0]?.id || '',
                      });
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  >
                    {countries.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Division display name (e.g. Kano State or Funtua LGA)"
                    value={newDivision.displayName}
                    onChange={(e) => setNewDivision({ ...newDivision, displayName: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-brand-700 px-4 py-2.5 font-semibold text-white hover:bg-brand-800"
                  >
                    Create Division
                  </button>
                </form>
                <div className="mt-4 text-xs text-slate-500">
                  Divisions in selected country: <strong>{divisions.length}</strong>
                </div>
              </div>
            </div>
          )}

          {/* ==================== VOICE CALL SIMULATOR ==================== */}
          {nav === 'voice' && (
            <div className="space-y-5">
              {/* Admin-Only Live Outbound AI Phone Call (Vonage) */}
              {(isMasterAdmin || (me.permissions || []).includes('CALL_MANAGE')) && (
                <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                        <PhoneCall className="h-3 w-3" /> Admin &amp; Lawyer Live Phone AI
                      </span>
                      <h2 className="mt-2 text-base font-bold text-slate-900">
                        Call My Phone — Live AI Voice, Lawyer Research &amp; Evidence Assistant
                      </h2>
                      <p className="mt-1 text-xs text-slate-600">
                        Triggers a real live phone call to your verified handset via Vonage Voice connected
                        directly to JusticeLine AI (NVIDIA Nemotron 3.5 Super VL + Groq + Gemini) grounded in
                        your 14 verified Nigerian statutes. Only authorised administrators can place outbound calls.
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={handleTriggerOutboundAiCall}
                    className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                  >
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700">
                        Phone Number (E.164 or Local)
                      </label>
                      <input
                        type="tel"
                        required
                        value={outboundPhone}
                        onChange={(e) => setOutboundPhone(e.target.value)}
                        placeholder="+2348069056081"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700">
                        AI Assistant Mode
                      </label>
                      <select
                        value={outboundMode}
                        onChange={(e) =>
                          setOutboundMode(e.target.value as 'LAWYER_RESEARCH' | 'EVIDENCE_PREP' | 'CITIZEN_ASSIST')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        <option value="LAWYER_RESEARCH">Lawyer Legal Research &amp; Statutes</option>
                        <option value="EVIDENCE_PREP">Evidence &amp; Case Strategy Prep</option>
                        <option value="CITIZEN_ASSIST">Citizen Rights / Police / FRSC</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700">
                        Preferred Language
                      </label>
                      <select
                        value={outboundLang}
                        onChange={(e) => setOutboundLang(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      >
                        <option value="en">English (Nigeria)</option>
                        <option value="ha">Hausa</option>
                        <option value="yo">Yoruba</option>
                        <option value="ig">Igbo</option>
                        <option value="ff">Fulfulde (Fulani)</option>
                        <option value="pcm">Nigerian Pidgin</option>
                        <option value="fr">French</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        disabled={outboundCalling}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        {outboundCalling ? 'Calling Your Phone...' : 'Call My Phone Now'}
                      </button>
                    </div>
                  </form>

                  {outboundResult && (
                    <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                      <strong>Call Started ({outboundResult.status})</strong> — Calling{' '}
                      <code>{outboundResult.to}</code> via {outboundResult.provider}. Call UUID:{' '}
                      <code>{outboundResult.callUuid}</code>
                    </div>
                  )}

                  {/* Instant Live 2-Way Client <-> Verified Lawyer Conference Bridge */}
                  <div className="mt-5 border-t border-emerald-200 pt-5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900">
                      Instant Client ↔ Verified Lawyer Live Conference Bridge
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Calls <strong>both</strong> the complainer&apos;s phone and the selected verified lawyer&apos;s phone simultaneously via Vonage and joins both into one live conference room without cutting off.
                    </p>
                    <form onSubmit={handleBridgeConferenceCall} className="mt-3 grid gap-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Client Phone Number
                        </label>
                        <input
                          required
                          value={bridgeClientPhone}
                          onChange={(e) => setBridgeClientPhone(e.target.value)}
                          placeholder="+23480..."
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Verified Lawyer to Connect
                        </label>
                        <select
                          value={bridgeLawyerPhone}
                          onChange={(e) => setBridgeLawyerPhone(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        >
                          <option value="+2348069056081">Barr. Abdullahi Tajuddeen (Free/Gov · Katsina)</option>
                          <option value="+2348163897409">Barr. Ahmad Abdullahi (Free/Gov · Katsina)</option>
                          <option value="+2348086791480">Barr. Anas Mannir Sanusi (Private · Katsina)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                          Case Reference (Optional)
                        </label>
                        <input
                          value={bridgeCaseRef}
                          onChange={(e) => setBridgeCaseRef(e.target.value)}
                          placeholder="JL-NG-2027-..."
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="submit"
                          disabled={bridgingConference}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-50"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          {bridgingConference ? 'Connecting Conference...' : 'Connect Conference Now'}
                        </button>
                      </div>
                    </form>
                    {bridgeResult && (
                      <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs text-brand-950">
                        <strong>Live Conference Room:</strong> <code>{bridgeResult.conferenceRoom}</code> ·{' '}
                        Client leg: <strong>{bridgeResult.complainerLeg?.ok ? 'Ringing' : 'Queued'}</strong> ·{' '}
                        Lawyer leg: <strong>{bridgeResult.lawyerLeg?.ok ? 'Ringing' : 'Queued'}</strong>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5 text-xs text-brand-950">
                <div className="text-sm font-bold text-brand-900">
                  Multi-Region Phone-First Helpline (No Internet Needed for Callers)
                </div>
                <p className="mt-1">
                  Configure your real regional dial-in numbers in{' '}
                  <strong>Master Admin → API Keys &amp; Integrations</strong> using{' '}
                  <strong>Africa&apos;s Talking Voice (+234 Nigeria / +233 Ghana / +254 Kenya)</strong>{' '}
                  or <strong>Twilio Programmable Voice</strong>. Point your telecom provider webhook to:
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-white p-2.5 font-mono text-[11px]">
                    <strong>Twilio Inbound:</strong> /api/v1/voice/twilio/webhook
                  </div>
                  <div className="rounded-lg bg-white p-2.5 font-mono text-[11px]">
                    <strong>Africa&apos;s Talking:</strong> /api/v1/voice/africastalking/webhook
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  Interactive Telephone Keypad &amp; Voice Simulator (Test Mode)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Mirrors the exact zero-internet telephone experience: dial in, press keypad keys
                  (1 English, 2 Hausa, 3 Yoruba, 4 Igbo, 5 French, 8 Open Phone-Only Case, 9 Child
                  Protection, 0 Human Officer), or speak your question. Recording is strictly OFF by default.
                </p>

                {!simSession ? (
                  <button
                    onClick={handleStartSimCall}
                    className="mt-4 rounded-xl bg-brand-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-800"
                  >
                    Dial Helpline (Start Simulated Call)
                  </button>
                ) : (
                  <div className="mt-4 space-y-4">
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                      <strong>{simSession.simulationNotice}</strong>
                      <div className="mt-1">
                        Session ID: <code>{simSession.session.internalSessionId}</code> · Recording:{' '}
                        <strong>OFF (Default)</strong>
                      </div>
                      {simSession.spokenGreeting && (
                        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white p-2.5 text-slate-800">
                          <span>{simSession.spokenGreeting}</span>
                          <ReadAloudButton text={simSession.spokenGreeting} label="Hear IVR" />
                        </div>
                      )}
                    </div>

                    {/* Telephone Keypad */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                      {[
                        { d: '1', lbl: '1 · English' },
                        { d: '2', lbl: '2 · Hausa' },
                        { d: '3', lbl: '3 · Yoruba' },
                        { d: '4', lbl: '4 · Igbo' },
                        { d: '5', lbl: '5 · French' },
                        { d: '8', lbl: '8 · Open Phone Case' },
                        { d: '9', lbl: '9 · Child Protection' },
                        { d: '0', lbl: '0 · Human Officer' },
                      ].map((k) => (
                        <button
                          key={k.d}
                          type="button"
                          onClick={() => handleSimTurn(undefined, k.d)}
                          className={`rounded-xl border px-3 py-2 font-bold transition ${
                            k.d === '9' || k.d === '0'
                              ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100'
                              : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-brand-50'
                          }`}
                        >
                          {k.lbl}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={(e) => handleSimTurn(e)} className="flex flex-wrap gap-2">
                      <input
                        value={simUtterance}
                        onChange={(e) => setSimUtterance(e.target.value)}
                        placeholder="Type or speak caller question..."
                        className="min-w-[200px] flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
                      />
                      <VoiceMicButton
                        label="Speak"
                        onTranscript={(spoken) =>
                          setSimUtterance((prev) => (prev ? `${prev} ${spoken}` : spoken))
                        }
                      />
                      <button
                        type="submit"
                        className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white"
                      >
                        Send Turn
                      </button>
                      <button
                        type="button"
                        onClick={handleEndSimCall}
                        className="rounded-xl border border-red-300 px-3.5 py-2 text-xs font-semibold text-red-700"
                      >
                        Hang Up
                      </button>
                    </form>

                    {simReply && (
                      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                          <div className="space-x-2">
                            <span className="font-bold text-slate-900">
                              Caller ID: <code>{simReply.callerIdCode || 'N/A'}</code>
                            </span>
                            {simReply.caseReference && (
                              <span className="font-bold text-brand-700">
                                Case: <code>{simReply.caseReference}</code>
                              </span>
                            )}
                            <span className="text-slate-500">({simReply.aiResponse.providerStatus})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <ReadAloudButton text={simReply.aiResponse.explanation} label="Listen" />
                            <button
                              type="button"
                              onClick={() => handleDownloadCallRecord(simSession.session.internalSessionId)}
                              className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white"
                            >
                              Download Call Record File
                            </button>
                          </div>
                        </div>

                        {/* Real Multi-Turn Conversation Transcript with Message IDs */}
                        <div className="max-h-60 space-y-2 overflow-y-auto">
                          {simTranscript.map((t, idx) => (
                            <div
                              key={idx}
                              className={`rounded-lg p-2.5 ${
                                t.speaker === 'CALLER' ? 'bg-brand-50 text-brand-950' : 'bg-white text-slate-800 shadow-sm'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                                <span>{t.speaker}</span>
                                {t.messageId && <code>Msg ID: {t.messageId}</code>}
                              </div>
                              <p className="mt-1">{t.text}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Official Call Summary, Emotional State, Action Taken & Reference Log */}
              {(me.permissions || []).includes('CALL_MANAGE') && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Official Call Summary, Action Taken &amp; Resolution Reference Log
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Every complaint records caller phone number, reference number, emotional state, call summary, action taken, and resolution status permanently in Neon Postgres.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={loadCallRecords}
                      disabled={loadingCallRecords}
                      className="rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                      {loadingCallRecords ? 'Loading...' : 'Refresh Call Records'}
                    </button>
                  </div>

                  {callRecords.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                      Click <strong>Refresh Call Records</strong> to load recorded calls, phone numbers, emotional triage states, actions taken, and resolution statuses.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {callRecords.map((rec: any) => {
                        const sr = rec.summaryRecord || {};
                        const emo = sr.emotionalState || 'CALM';
                        const resStatus = sr.resolutionStatus || 'OPEN';
                        return (
                          <div
                            key={rec.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900">
                                  Ref: {sr.referenceNumber || rec.internalSessionId}
                                </span>
                                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-800">
                                  Phone: {sr.callerPhoneNumber || 'Protected'}
                                </span>
                                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                                  Lang: {String(sr.preferredLanguage || 'en').toUpperCase()}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    emo === 'URGENT_TRAUMA' || emo === 'CRYING_OR_PANIC'
                                      ? 'bg-rose-100 text-rose-800'
                                      : emo === 'DISTRESSED'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  Emotion: {emo}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    resStatus === 'RESOLVED' || resStatus === 'CLOSED'
                                      ? 'bg-emerald-700 text-white'
                                      : 'bg-amber-600 text-white'
                                  }`}
                                >
                                  Status: {resStatus}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                {resStatus !== 'RESOLVED' && resStatus !== 'CLOSED' && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkCallResolved(rec.internalSessionId)}
                                    className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                  >
                                    Mark Resolved
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDownloadCallRecord(rec.internalSessionId)}
                                  className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                                >
                                  Download JSON
                                </button>
                              </div>
                            </div>
                            <p className="mt-2 text-slate-700">
                              <strong>Action Taken:</strong> {sr.actionTaken || 'LOGGED'}
                              {sr.resolutionNotes ? ` — ${sr.resolutionNotes}` : ''}
                            </p>
                            <p className="mt-1 text-slate-600">
                              <strong>Call Summary:</strong> {sr.callSummary || 'Recorded'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================== SECURITY, MFA & AUDIT ==================== */}
          {nav === 'security' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  Multi-Factor Authentication (TOTP MFA)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Status: <strong>{me.mfaEnabled ? 'Enabled' : 'Not Enabled'}</strong>. Recommended
                  for all Global, Country, State, LGA, and Legal Review Officers.
                </p>
                {!mfaSetup ? (
                  <button
                    onClick={async () => {
                      const res = await apiFetch('/auth/mfa/setup', { method: 'POST' });
                      setMfaSetup(res);
                    }}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-800"
                  >
                    <Lock className="h-3.5 w-3.5" /> Generate TOTP MFA Secret
                  </button>
                ) : (
                  <form onSubmit={handleEnableMfa} className="mt-4 space-y-3 text-xs">
                    <div className="rounded-xl bg-brand-50 p-3 text-brand-900">
                      Secret: <code>{mfaSetup.secret}</code>
                    </div>
                    <input
                      required
                      placeholder="Enter 6-digit code from authenticator app"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white"
                    >
                      Verify &amp; Enable MFA
                    </button>
                  </form>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900">
                  Immutable Audit Trail ({auditLogs.length})
                </h2>
                <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto text-[11px]">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="rounded-lg bg-slate-50 px-3 py-2">
                      <span className="font-bold text-slate-900">{log.action}</span>{' '}
                      <span
                        className={
                          log.outcome === 'DENIED'
                            ? 'font-bold text-red-700'
                            : 'font-semibold text-emerald-700'
                        }
                      >
                        [{log.outcome}]
                      </span>{' '}
                      · {log.resourceType}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
