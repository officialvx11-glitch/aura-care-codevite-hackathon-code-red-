import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Languages,
  Mic,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';

const FOUR_PILLARS = [
  {
    index: '01',
    verb: 'Understand',
    title: 'Multilingual Safety-Screened Intake',
    detail:
      'Captures spoken or typed requests in English, Hindi, and Hinglish while screening every turn through an independent non-diagnostic safety gate.',
  },
  {
    index: '02',
    verb: 'Remember',
    title: 'Continuous 17-State Memory',
    detail:
      'Maintains verified patient identity, pending booking actions, and administrative context across multi-turn topic changes and reconnections.',
  },
  {
    index: '03',
    verb: 'Act',
    title: 'Confirmed Hospital Tool Execution',
    detail:
      'Executes Zod-validated slot checks, bound confirmation prompts, arrival check-in tokens, and billing status lookups against Firestore.',
  },
  {
    index: '04',
    verb: 'Escalate',
    title: 'Deterministic Human Takeover',
    detail:
      'Interrupts autonomous flows immediately on emergency cues, clinical advice requests, or caller distress—delivering structured summaries to staff.',
  },
];

const JOURNEY_STEPS = [
  {
    index: '01',
    stage: 'Registration & Verification',
    title: 'Identity & MRN Resolution',
    detail:
      'Matches synthetic phone number and date of birth against the hospital registry or creates a new synthetic patient profile cleanly before private data access.',
    systemAction: 'POST /api/tools/verify_patient',
  },
  {
    index: '02',
    stage: 'Administrative Intake',
    title: 'Bilingual Context Capture',
    detail:
      'Records visit preferences, language mode (English, हिन्दी, Hinglish), and accessibility notes into a versioned Firestore patient journey.',
    systemAction: 'POST /api/tools/save_intake',
  },
  {
    index: '03',
    stage: 'Appointment Booking',
    title: 'Confirmed Slot Coordination',
    detail:
      'Queries real consultant slots across Cardiology, General Medicine, Orthopedics, and Pediatrics and enforces explicit patient confirmation before committing.',
    systemAction: 'POST /api/tools/book_appointment',
  },
  {
    index: '04',
    stage: 'Pre-Visit Preparation',
    title: 'Grounded Protocol Guidance',
    detail:
      'Delivers approved fasting rules, arrival windows, and document checklists cited strictly from staff-published hospital_knowledge documents.',
    systemAction: 'POST /api/tools/get_preparation_instructions',
  },
  {
    index: '05',
    stage: 'Arrival & Check-In',
    title: 'Wing Routing & Token Issuance',
    detail:
      'Confirms arrival at the outpatient wing, issues a department queue token, and provides Gate 2 wheelchair or parking wayfinding.',
    systemAction: 'POST /api/tools/check_in_patient',
  },
  {
    index: '06',
    stage: 'Queue Coordination',
    title: 'Live Waiting Room Visibility',
    detail:
      'Synchronizes live queue wait estimates and staff call status across both the patient portal and the staff operations queue desk.',
    systemAction: 'PATCH /api/hospital/queues/:id',
  },
  {
    index: '07',
    stage: 'Billing & Reports',
    title: 'Administrative Ledger & Desk Status',
    detail:
      'Surfaces cashless TPA pre-authorization, co-pay settlement status, and diagnostic report readiness without interpreting clinical lab values.',
    systemAction: 'POST /api/hospital/billing/:id/settle',
  },
  {
    index: '08',
    stage: 'Post-Visit Follow-Up',
    title: 'Continuity Scheduling',
    detail:
      'Schedules routine administrative revisit dates and closes the outpatient visit cycle cleanly on the persistent journey timeline.',
    systemAction: 'POST /api/tools/create_followup',
  },
  {
    index: '09',
    stage: 'Human Oversight',
    title: 'Live Staff Escalation & Takeover',
    detail:
      'Transfers emergencies, unverified prep questions, or direct human requests into the Staff Escalation Inbox with live browser takeover.',
    systemAction: 'POST /api/handoffs/:id/action',
  },
];

export function LandingPage() {
  const [selectedStep, setSelectedStep] = useState(0);
  const [showcaseMode, setShowcaseMode] = useState<'patient' | 'staff'>('patient');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [loungeImgFailed, setLoungeImgFailed] = useState(false);
  const [deskImgFailed, setDeskImgFailed] = useState(false);

  const activeJourney = JOURNEY_STEPS[selectedStep];

  return (
    <div className="min-h-screen bg-[#F5F3ED] aura-paper-grain text-[#172C28]">
      <PublicHeader />

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-14 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono tracking-wide text-[#4A5D59] mb-4">
                AURA CARE AI · AUTONOMOUS HOSPITAL RECEPTIONIST
              </p>
              <h1 className="font-display text-5xl sm:text-6xl lg:text-[64px] text-[#172C28] leading-[1.02] tracking-tight">
                Care begins with a conversation.
              </h1>
              <p className="mt-5 font-display text-2xl text-[#174C43] leading-snug">
                One intelligent receptionist. One continuous patient journey.
              </p>
              <p className="mt-5 text-sm sm:text-base text-[#4A5D59] leading-relaxed max-w-xl">
                AURA manages the administrative outpatient lifecycle—from multilingual voice intake
                through identity verification, confirmed scheduling, pre-visit prep, check-in queue
                coordination, billing status, and deterministic human handoff.
              </p>
            </div>

            <div className="mt-10 pt-8 border-t border-[#172C28]/12">
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  to="/patient/voice"
                  className="glass-btn-primary inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-medium whitespace-nowrap min-h-[44px]"
                >
                  <Mic className="w-4 h-4" />
                  Start Voice Conversation
                </Link>
                <Link
                  to="/staff/login"
                  className="glass-btn inline-flex items-center gap-2 px-6 py-3.5 text-sm font-medium whitespace-nowrap min-h-[44px]"
                >
                  Staff Portal
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <p className="mt-4 text-xs text-[#4A5D59]">
                Synthetic-data operational prototype · Non-diagnostic hospital receptionist ·
                English, हिन्दी &amp; Hinglish
              </p>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[360px] border border-[#172C28]/14 bg-[#DCE8DF]/40 overflow-hidden relative">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_hospital_atrium_1796833423746.jpg"
                  alt="Calm sunlit hospital reception atrium with limestone walls and indoor greenery"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col justify-end p-8 bg-gradient-to-br from-[#DCE8DF] to-[#F5F3ED]">
                  <p className="font-display text-3xl text-[#172C28]">
                    Calm front-desk coordination for every arrival.
                  </p>
                </div>
              )}
              <div className="absolute bottom-4 left-4 right-4 bg-[#0B1814]/88 backdrop-blur-md border border-[#C5AB7C]/35 px-4 py-3 text-xs text-[#F5F3ED] flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[#C5AB7C]">CODERED &apos;26 · CASSETTE LABS</span>
                <span className="text-[#B8C9B5]">
                  Server Gemini Orchestration · Independent Safety Gate · Firestore State Machine
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Understand · Remember · Act · Escalate Strip */}
        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#172C28]/14 bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#172C28]/12">
          {FOUR_PILLARS.map((pillar) => (
            <div key={pillar.index} className="p-6 lg:p-7 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono text-xs text-[#C5AB7C] font-semibold">
                    {pillar.index}
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#174C43]">
                    {pillar.verb}
                  </span>
                </div>
                <h2 className="font-display text-2xl text-[#172C28] mb-2">{pillar.title}</h2>
                <p className="text-xs text-[#4A5D59] leading-relaxed">{pillar.detail}</p>
              </div>
              <div className="h-px bg-[#172C28]/10" />
            </div>
          ))}
        </div>
      </section>

      {/* Authentic Product Interface Showcase (Mirrors Real Patient & Staff Views) */}
      <section className="border-t border-[#172C28]/12 bg-[#0B1814] aura-obsidian-grid text-[#F5F3ED]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="font-mono text-xs tracking-wider text-[#C5AB7C] mb-2">
                DUAL-WORKSPACE ARCHITECTURE
              </p>
              <h2 className="font-display text-4xl sm:text-5xl text-[#F5F3ED] leading-tight">
                Live Patient Reception &amp; Staff Escalation Console.
              </h2>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl border border-[#C5AB7C]/30 bg-white/5 w-fit">
              <button
                type="button"
                onClick={() => setShowcaseMode('patient')}
                className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors min-h-[40px] ${
                  showcaseMode === 'patient'
                    ? 'bg-[#C5AB7C] text-[#0B1814] font-semibold'
                    : 'text-[#B8C9B5] hover:text-white'
                }`}
              >
                Patient Voice Desk
              </button>
              <button
                type="button"
                onClick={() => setShowcaseMode('staff')}
                className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors min-h-[40px] ${
                  showcaseMode === 'staff'
                    ? 'bg-[#C5AB7C] text-[#0B1814] font-semibold'
                    : 'text-[#B8C9B5] hover:text-white'
                }`}
              >
                Staff Escalation Inbox
              </button>
            </div>
          </div>

          <div className="border border-[#C5AB7C]/30 bg-[#F5F3ED] text-[#172C28]">
            <div className="px-5 py-3 border-b border-[#172C28]/12 bg-[#EBE7DD]/80 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-mono text-[#172C28]">
                {showcaseMode === 'patient'
                  ? 'Route Preview: /patient/voice'
                  : 'Route Preview: /staff/escalations'}
              </span>
              <Link
                to={showcaseMode === 'patient' ? '/patient/voice' : '/staff/login'}
                className="inline-flex items-center gap-1.5 font-semibold text-[#174C43] hover:underline"
              >
                <span>
                  {showcaseMode === 'patient'
                    ? 'Open Live Voice Receptionist'
                    : 'Open Staff Operations Portal'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {showcaseMode === 'patient' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#172C28]/12">
                <div className="lg:col-span-5 p-6 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#4A5D59]">LANGUAGE: EN + HI (HINGLISH)</span>
                    <span className="font-mono text-[#174C43]">SAFETY GATE ACTIVE</span>
                  </div>
                  <div className="border border-[#172C28]/12 bg-white p-4">
                    <p className="text-xs font-semibold text-[#172C28] mb-1">
                      Web Audio API RMS Meter &amp; Transcript Composer
                    </p>
                    <p className="text-xs text-[#4A5D59] leading-relaxed">
                      Captures real microphone audio via AudioContext AnalyserNode or multilingual
                      text queries, showing explicit booking confirmations before committing slots.
                    </p>
                  </div>
                  <div className="border border-[#174C43]/25 bg-[#DCE8DF]/55 p-4 text-xs space-y-1">
                    <p className="font-semibold text-[#172C28]">Explicit Patient Confirmation</p>
                    <p className="text-[#4A5D59]">
                      &ldquo;Confirm Cardiology slot with Dr. Arvind Mehta · Confirmation ID required
                      before atomic slot lock.&rdquo;
                    </p>
                  </div>
                </div>
                <div className="lg:col-span-7 p-6 space-y-3 bg-white">
                  <div className="border border-[#172C28]/12 bg-[#F5F3ED] p-3.5 text-xs">
                    <p className="font-semibold text-[#172C28] mb-1">Caller (en-hi)</p>
                    <p className="text-[#4A5D59]">
                      Mujhe Cardiology department mein Dr. Arvind Mehta ke available slots bataiye.
                    </p>
                  </div>
                  <div className="border border-[#174C43]/25 bg-[#DCE8DF]/35 p-3.5 text-xs space-y-1.5">
                    <p className="font-semibold text-[#172C28]">AURA Receptionist (AI)</p>
                    <p className="text-[#172C28] leading-relaxed">
                      Dr. Arvind Mehta (Cardiology, Wing B Floor 2) ke paas open slots available
                      hain. Confirm karne se pehle main aapko exact slot summary dikhaungi.
                    </p>
                    <p className="font-mono text-[11px] text-[#174C43]">
                      Tools: list_available_slots · prepare_appointment_confirmation
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#172C28]/12">
                <div className="lg:col-span-6 p-6 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#B63D3D] font-semibold">
                      CRITICAL · URGENT_OR_DISTRESSED
                    </span>
                    <span className="font-mono text-[#4A5D59]">PENDING STAFF ACK</span>
                  </div>
                  <h3 className="font-display text-2xl text-[#172C28]">
                    Structured Redacted Handoff Summary
                  </h3>
                  <p className="text-xs text-[#4A5D59] leading-relaxed">
                    Every emergency red flag, diagnostic interpretation request, or manual human
                    request pauses autonomous scheduling and syncs via Firestore real-time
                    listeners to authorized hospital coordinators.
                  </p>
                </div>
                <div className="lg:col-span-6 p-6 bg-white space-y-3 text-xs">
                  <p className="font-semibold text-[#172C28]">Staff Lifecycle Actions</p>
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] text-center">
                    <div className="border border-[#B63D3D]/35 bg-[#F9EBEB] p-2.5 text-[#B63D3D]">
                      1. Acknowledge
                    </div>
                    <div className="border border-[#174C43]/35 bg-[#DCE8DF]/65 p-2.5 text-[#172C28]">
                      2. Accept Takeover
                    </div>
                    <div className="border border-[#172C28]/15 bg-[#F5F3ED] p-2.5 text-[#172C28]">
                      3. Resolve Ticket
                    </div>
                  </div>
                  <p className="text-[#4A5D59]">
                    While <span className="font-mono text-[#172C28]">STAFF_CONNECTED</span>, AI
                    replies pause automatically and verified staff messages stream directly to the
                    patient screen.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive 9-Stage Patient Journey */}
      <section id="journey" className="border-t border-[#172C28]/12 bg-white/55">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
          <div className="max-w-2xl mb-12">
            <p className="font-mono text-xs text-[#4A5D59] mb-2">CONTINUOUS PATIENT JOURNEY</p>
            <h2 className="font-display text-4xl text-[#172C28] leading-tight">
              One persistent 17-state machine across nine hospital touchpoints.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-2">
              {JOURNEY_STEPS.map((step, idx) => {
                const isSelected = idx === selectedStep;
                return (
                  <button
                    key={step.index}
                    type="button"
                    onClick={() => setSelectedStep(idx)}
                    className={`w-full text-left px-5 py-3.5 flex items-center justify-between gap-4 min-h-[44px] ${
                      isSelected ? 'glass-btn-sage font-semibold' : 'glass-btn-subtle'
                    }`}
                  >
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span className="font-mono text-xs tabular-nums text-[#174C43] shrink-0">
                        {step.index}
                      </span>
                      <span className="text-sm font-semibold truncate">{step.stage}</span>
                    </div>
                    <ArrowRight
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isSelected ? 'text-[#172C28] translate-x-0.5' : 'text-[#4A5D59]/50'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 border border-[#172C28]/14 bg-white p-8 lg:p-10 aura-grid-surface">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#172C28]/10 pb-5 mb-6">
                <span className="font-mono text-xs text-[#174C43] tabular-nums">
                  Stage {activeJourney.index} · {activeJourney.stage}
                </span>
                <span className="font-mono text-xs text-[#4A5D59]">
                  {activeJourney.systemAction}
                </span>
              </div>

              <h3 className="font-display text-3xl text-[#172C28] mb-4">{activeJourney.title}</h3>
              <p className="text-base text-[#4A5D59] leading-relaxed mb-8">
                {activeJourney.detail}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-[#172C28]/10">
                <Link
                  to="/patient/verify"
                  className="glass-btn px-4 py-3 text-sm font-medium flex items-center justify-between min-h-[44px]"
                >
                  <span>Open Patient Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/staff/journeys"
                  className="glass-btn px-4 py-3 text-sm font-medium flex items-center justify-between min-h-[44px]"
                >
                  <span>Inspect Journey Timeline</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="capabilities" className="border-t border-[#172C28]/12">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="font-mono text-xs text-[#4A5D59] mb-2">CORE CAPABILITIES</p>
              <h2 className="font-display text-4xl text-[#172C28] leading-tight mb-5">
                Built for calm, bilingual hospital operations.
              </h2>
              <p className="text-sm text-[#4A5D59] leading-relaxed mb-8">
                Every workflow connects real speech input, structured Gemini function calling,
                grounded policy lookup, and persistent Firestore state without fabricating
                integrations or clinical claims.
              </p>

              <div className="border border-[#172C28]/12 overflow-hidden aspect-[4/3] bg-[#DCE8DF]/40">
                {!loungeImgFailed ? (
                  <img
                    src="/src/assets/images/patient_consultation_lounge_1796833423464.jpg"
                    alt="Minimalist outpatient lounge with sage upholstery and daylight"
                    referrerPolicy="no-referrer"
                    onError={() => setLoungeImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full p-6 flex items-end bg-[#DCE8DF]" />
                )}
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#172C28]/12 border-t border-b border-[#172C28]/12">
              <div className="py-7 flex gap-5">
                <Languages className="w-5 h-5 text-[#174C43] shrink-0 mt-1" />
                <div>
                  <h3 className="text-lg font-semibold text-[#172C28]">
                    01. English, Hindi &amp; Code-Switched Voice Interaction
                  </h3>
                  <p className="mt-2 text-sm text-[#4A5D59] leading-relaxed">
                    Designed for natural Indian hospital conversations—from formal English to
                    Devanagari Hindi and mixed Hinglish requests—routed through an abstracted
                    Sarvam streaming STT/TTS interface.
                  </p>
                </div>
              </div>

              <div className="py-7 flex gap-5">
                <CheckCircle2 className="w-5 h-5 text-[#174C43] shrink-0 mt-1" />
                <div>
                  <h3 className="text-lg font-semibold text-[#172C28]">
                    02. Structured Hospital Tool Execution
                  </h3>
                  <p className="mt-2 text-sm text-[#4A5D59] leading-relaxed">
                    Server-side Gemini orchestration invokes Zod-validated endpoints for identity
                    verification, consultant slot search, appointment booking, queue check-in, and
                    billing/report status retrieval.
                  </p>
                </div>
              </div>

              <div className="py-7 flex gap-5">
                <UserCheck className="w-5 h-5 text-[#174C43] shrink-0 mt-1" />
                <div>
                  <h3 className="text-lg font-semibold text-[#172C28]">
                    03. Grounded Hospital Knowledge Retrieval
                  </h3>
                  <p className="mt-2 text-sm text-[#4A5D59] leading-relaxed">
                    Visiting hours, fasting rules, wing navigation, and cashless TPA policies are
                    retrieved from the hospital knowledge registry with explicit citations,
                    approval-gated and editable by authorized staff.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clinical Safety & Human Oversight */}
      <section id="safety" className="border-t border-[#172C28]/12 bg-white/60">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B63D3D] mb-3">
                <ShieldAlert className="w-4 h-4" />
                <span>Independent Clinical Safety &amp; Escalation Layer</span>
              </div>
              <h2 className="font-display text-4xl text-[#172C28] leading-tight mb-5">
                Strict non-diagnostic boundaries with deterministic human handoff.
              </h2>
              <p className="text-sm sm:text-base text-[#4A5D59] leading-relaxed mb-8">
                AURA is explicitly NOT a diagnostic chatbot, symptom checker, or treatment
                recommendation engine. An independent server-side safety layer evaluates every
                inbound utterance before AI orchestration and verifies every outbound reply before
                delivery—failing closed if uncertain.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#172C28]/12">
                <div>
                  <p className="text-sm font-semibold text-[#172C28] mb-1.5">Emergency Red Flags</p>
                  <p className="text-xs text-[#4A5D59] leading-relaxed">
                    Chest pain, dyspnea, bleeding, or crisis triggers immediately direct callers to
                    112 / Emergency Gate 1 and raise a critical staff alert.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#172C28] mb-1.5">Diagnostic Refusal</p>
                  <p className="text-xs text-[#4A5D59] leading-relaxed">
                    Requests to interpret lab results, diagnose symptoms, or suggest medication are
                    refused and redirected to licensed physicians.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#172C28] mb-1.5">Structured Handoffs</p>
                  <p className="text-xs text-[#4A5D59] leading-relaxed">
                    Every escalation writes a redacted summary—priority, rules, journey stage, and
                    transcript excerpt—directly to the Staff Inbox.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="border border-[#172C28]/12 overflow-hidden aspect-[4/3] bg-[#DCE8DF]/40">
                {!deskImgFailed ? (
                  <img
                    src="/src/assets/images/clinical_operations_desk_1796833424223.jpg"
                    alt="Hospital care coordination desk with clinical supervisor reviewing escalation workflows"
                    referrerPolicy="no-referrer"
                    onError={() => setDeskImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full p-6 bg-[#DCE8DF]" />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Overview */}
      <section id="architecture" className="border-t border-[#172C28]/12">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
          <div className="max-w-2xl mb-12">
            <p className="font-mono text-xs text-[#4A5D59] mb-2">SYSTEM ARCHITECTURE</p>
            <h2 className="font-display text-4xl text-[#172C28] leading-tight">
              Modular separation across voice, safety, orchestration, and persistence.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="border border-[#172C28]/12 bg-white/80 p-6">
              <p className="font-mono text-xs text-[#174C43] mb-3">01 · Voice Interface</p>
              <h3 className="text-base font-semibold text-[#172C28] mb-2">
                Abstracted Voice Provider
              </h3>
              <p className="text-xs text-[#4A5D59] leading-relaxed">
                Web Audio API real-time RMS waveform paired with a server-side Sarvam STT/TTS
                provider adapter that transparently surfaces connection status.
              </p>
            </div>

            <div className="border border-[#172C28]/12 bg-white/80 p-6">
              <p className="font-mono text-xs text-[#174C43] mb-3">02 · Safety Gate</p>
              <h3 className="text-base font-semibold text-[#172C28] mb-2">
                Pre &amp; Post Safety Rules
              </h3>
              <p className="text-xs text-[#4A5D59] leading-relaxed">
                Independent hybrid classifier blocking clinical/diagnostic drift across English,
                Hindi, and Hinglish before and after model generation.
              </p>
            </div>

            <div className="border border-[#172C28]/12 bg-white/80 p-6">
              <p className="font-mono text-xs text-[#174C43] mb-3">03 · AI &amp; Knowledge</p>
              <h3 className="text-base font-semibold text-[#172C28] mb-2">
                Server-Side Gemini SDK
              </h3>
              <p className="text-xs text-[#4A5D59] leading-relaxed">
                Runs on the Node.js server with structured function calling, Zod input validation,
                rate limiting, and grounded policy citations.
              </p>
            </div>

            <div className="border border-[#172C28]/12 bg-white/80 p-6">
              <p className="font-mono text-xs text-[#174C43] mb-3">04 · Persistence &amp; Auth</p>
              <h3 className="text-base font-semibold text-[#172C28] mb-2">
                Firestore &amp; Staff RBAC
              </h3>
              <p className="text-xs text-[#4A5D59] leading-relaxed">
                Firebase Authentication for staff supervisors, hardened Firestore rules, atomic
                transactions, and redacted audit logs.
              </p>
            </div>
          </div>

          {/* Transparent Prototype Disclosure Box */}
          <div className="mt-10 border border-[#C5AB7C]/45 bg-white p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#174C43] shrink-0 mt-0.5" />
              <div className="text-xs text-[#4A5D59] leading-relaxed max-w-3xl">
                <strong className="text-[#172C28]">Operational Prototype Disclosure:</strong> AURA
                Care AI operates exclusively on synthetic hospital profiles (MRNs, sample schedules,
                and sandbox invoices) for the CodeRed &apos;26 Cassette Labs Hackathon. It does not
                process real Protected Health Information (PHI) and does not substitute for licensed
                clinical triage.
              </div>
            </div>
            <Link
              to="/patient/voice"
              className="glass-btn-dark px-5 py-2.5 text-xs font-medium whitespace-nowrap shrink-0"
            >
              Launch Prototype
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#172C28]/12 bg-[#0B1814] text-[#F5F3ED]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <p className="font-display text-xl text-[#F5F3ED]">AURA Care AI</p>
            <p className="text-xs text-[#B8C9B5] mt-1 max-w-xl leading-relaxed">
              Synthetic-Data Prototype built for CodeRed &apos;26 Cassette Labs Challenge: The
              Autonomous Hospital Receptionist. No real patient PHI is stored or processed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#C5AB7C]">
            <Link to="/patient/voice" className="hover:underline underline-offset-4">
              Patient Portal
            </Link>
            <Link to="/staff/login" className="hover:underline underline-offset-4">
              Staff Console
            </Link>
            <Link to="/staff/health" className="hover:underline underline-offset-4">
              System Health
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
