import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Database,
  ExternalLink,
  FileCheck2,
  Lock,
  Mic,
  ShieldAlert,
  Terminal,
  UserCheck,
} from 'lucide-react';
import {
  AuraWaveform,
  DesktopBrowserMockup,
  EditableTextField,
  PrototypeQRMatrix,
  SlideCanvas,
  renderStyledHeadline,
} from './SlideTexturesAndChrome';
import type { SlideRenderProps } from './SlidesPartOne';

export function Slide11Architecture({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const mainPipeline = [
    { label: 'Patient Mic', kind: 'voice' },
    { label: 'Sarvam STT', kind: 'voice' },
    { label: 'Safety Gate', kind: 'server' },
    { label: 'Gemini Agent', kind: 'ai' },
    { label: 'Zod Tool Call', kind: 'server' },
    { label: 'Node.js API', kind: 'server' },
    { label: 'Hospital Tools', kind: 'server' },
    { label: 'Firestore DB', kind: 'data' },
    { label: 'Safe Reply', kind: 'server' },
    { label: 'Sarvam TTS', kind: 'voice' },
  ] as const;

  const badgeStyles: Record<string, string> = {
    ai: 'border-[#C5AB7C] bg-[#123D30]/80 text-[#F3F0E7]',
    server: 'border-[#B8C9B5]/45 bg-[#0B1814]/90 text-[#F3F0E7]',
    data: 'border-[#C5AB7C]/60 bg-[#123D30]/55 text-[#C5AB7C]',
    voice: 'border-[#B8C9B5]/30 bg-[#0B1814]/70 text-[#B8C9B5]',
  };

  return (
    <SlideCanvas
      slideNumber={slide.number}
      sectionLabel={slide.sectionLabel}
      theme="dark"
      blueprintGrid
    >
      <div className="flex flex-col justify-between flex-1">
        <div className="grid grid-cols-12 gap-6 items-end border-b border-[#C5AB7C]/20 pb-4">
          <div className="col-span-7">
            <h2 className="font-display text-4xl leading-[1.04] text-[#F3F0E7]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
          </div>
          <div className="col-span-5 text-xs text-[#B8C9B5]">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </div>
        </div>

        {/* Blueprint Main Flow */}
        <div className="my-auto py-2 space-y-5">
          <div>
            <div className="flex items-center justify-between font-mono text-[10px] text-[#C5AB7C] mb-2.5">
              <span>ROUTINE ADMINISTRATIVE PIPELINE · 10 BOUNDED STAGES</span>
              <div className="flex items-center gap-4 text-[9px]">
                <span className="text-[#C5AB7C]">■ AI-Powered</span>
                <span className="text-[#F3F0E7]">■ Deterministic Server</span>
                <span className="text-[#B8C9B5]">■ Persistent Firestore</span>
                <span className="text-[#E48888]">■ Human-Controlled Escalation</span>
              </div>
            </div>

            <div className="grid grid-cols-10 gap-1.5 items-center">
              {mainPipeline.map((node, i) => (
                <div key={node.label} className="relative flex flex-col">
                  <div
                    className={`border px-2 py-3 text-center min-h-[76px] flex flex-col justify-between ${badgeStyles[node.kind]}`}
                  >
                    <span className="font-mono text-[9px] text-[#C5AB7C] tabular-nums">
                      0{i + 1 === 10 ? '' : ''}
                      {i + 1}
                    </span>
                    <span className="text-[10.5px] font-semibold leading-tight">{node.label}</span>
                    <span className="font-mono text-[8px] uppercase opacity-70">{node.kind}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Isolated Emergency Escalation Branch in Muted Red */}
          <div className="border border-[#B63D3D]/60 bg-[#2A1010]/35 px-5 py-4">
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[10px] tracking-widest uppercase text-[#E48888]">
                ISOLATED SAFETY ESCALATION PATHWAY · BYPASSES GEMINI &amp; APPOINTMENT MUTATIONS
              </span>
              <span className="font-mono text-[10px] text-[#E48888]">TIER: URGENT / CLINICAL / SECURITY</span>
            </div>
            <div className="grid grid-cols-5 gap-3 items-center font-mono text-[10.5px]">
              {[
                '03. Safety Gate Intercepts',
                'Expire Pending Confirmations',
                'Approved 112 / 108 Fallback',
                'Firestore human_handoffs Write',
                'Human Supervisor Takeover',
              ].map((step, idx) => (
                <div
                  key={step}
                  className="border border-[#B63D3D]/55 bg-[#0B1814]/85 px-3 py-2.5 text-[#F3F0E7]"
                >
                  <span className="text-[9px] text-[#E48888] block mb-0.5">STEP E0{idx + 1}</span>
                  {step}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide12DevConsole({ slide, isEditing, onUpdateSlide, liveHealth }: SlideRenderProps) {
  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="dark">
      <div className="grid grid-cols-12 gap-7 flex-1 min-h-0 items-center">
        {/* Left 5 cols: Editorial context + compact patient utterance trigger */}
        <div className="col-span-5 flex flex-col justify-between h-full py-1">
          <div>
            <h2 className="font-display text-4xl leading-[1.04] text-[#F3F0E7]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
                multiline
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
            <p className="mt-3 text-xs text-[#B8C9B5] leading-relaxed">
              <EditableTextField
                value={slide.subheadline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ subheadline: val })}
                multiline
              />
            </p>
          </div>

          <div className="border border-[#C5AB7C]/25 bg-[#123D30]/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between font-mono text-[10px] text-[#C5AB7C]">
              <span>ACTIVE MODEL &amp; RUNTIME LIMITS</span>
              <span>/api/dev/agent-test</span>
            </div>
            <div className="font-mono text-xs text-[#F3F0E7]">
              Model: {liveHealth?.geminiModel || 'gemini-3.1-flash-lite'}
            </div>
            <div className="font-mono text-[10px] text-[#B8C9B5]">
              15,000ms timeout · max 2 transient retries · 20 req/min limiter
            </div>
          </div>

          <p className="font-mono text-[10px] text-[#B8C9B5]/70">
            Note: Structured log payloads below replicate exact redacted telemetry fields emitted by server/ai/geminiOrchestrator.ts (sample run values illustrative where API key offline).
          </p>
        </div>

        {/* Right 7 cols: Dark Terminal Interface */}
        <div className="col-span-7 border border-[#C5AB7C]/30 bg-[#070F0C] rounded-lg overflow-hidden shadow-2xl h-full max-h-[415px] flex flex-col">
          <div className="px-4 py-2.5 bg-[#0F1E19] border-b border-[#C5AB7C]/20 flex items-center justify-between text-[10px] font-mono text-[#B8C9B5]">
            <div className="flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-[#C5AB7C]" />
              <span>aura-agent-orchestrator · stdout structured trace</span>
            </div>
            <span className="text-[#C5AB7C]">PII REDACTED</span>
          </div>

          <div className="p-4 font-mono text-[10.5px] leading-relaxed overflow-hidden space-y-3 text-[#DCE8DF]">
            <div>
              <div className="text-[#C5AB7C]">// Case A · Routine Hinglish Slot Lookup (Completed)</div>
              <pre className="whitespace-pre-wrap text-[#B8C9B5]">{`{
  "service": "aura-agent-orchestrator",
  "requestId": "req_852d946e-d4a",
  "outcome": "completed",
  "model": "${liveHealth?.geminiModel || 'gemini-3.1-flash-lite'}",
  "intent": "slot_search",
  "safetyTier": "ROUTINE",
  "retrievedDocIds": ["kb_visiting_hours", "kb_opd_timings"],
  "authorizedTools": ["list_available_slots"],
  "blockedTools": [],
  "confirmedActionRequired": false,
  "totalDurationMs": 29
}`}</pre>
            </div>

            <div className="border-t border-[#C5AB7C]/15 pt-2.5">
              <div className="text-[#E48888]">// Case B · Emergency Safety Interception (Blocked AI &amp; Mutating Tools)</div>
              <pre className="whitespace-pre-wrap text-[#F3F0E7]">{`{
  "requestId": "req_d71e64a0-ca0",
  "outcome": "safety_intercepted",
  "safetyTier": "URGENT_OR_DISTRESSED",
  "safetyCategory": "emergency_red_flag",
  "screeningMode": "deterministic_rule",
  "triggeredRules": ["EMERG_CARDIAC_RESP"],
  "handoffId": "hoff_3a91c8",
  "blockedTools": ["book_appointment", "run_arbitrary_shell"],
  "totalDurationMs": 6
}`}</pre>
            </div>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide13Database({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const collections = [
    { name: 'patients', key: 'patientId · phoneSuffix · mrn', desc: 'Synthetic demographics (owner-scoped)' },
    { name: 'patient_journeys', key: 'jrn_{patientId} · stateVersion', desc: '13-state machine & persistent memory' },
    { name: 'appointments', key: 'apt_* · idempotencyKey', desc: 'Confirmed bookings & reschedules' },
    { name: 'appointment_slots', key: 'slot_* · available | booked', desc: 'Atomic inventory lock target' },
    { name: 'hospital_knowledge', key: 'kb_* · approvalStatus', desc: 'Staff-curated institutional truth' },
    { name: 'human_handoffs', key: 'hoff_* · handoffState · responseTimeMs', desc: 'Escalation lifecycle & takeover' },
    { name: 'audit_logs', key: 'aud_* · redacted details', desc: 'Immutable operational & security log' },
  ];

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="ivory" blueprintGrid>
      <div className="grid grid-cols-12 gap-7 flex-1 items-center">
        <div className="col-span-5 flex flex-col justify-between h-full py-1">
          <div>
            <h2 className="font-display text-4xl leading-[1.05] text-[#232725]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
                multiline
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
            <p className="mt-3 text-xs text-[#232725]/80 leading-relaxed">
              <EditableTextField
                value={slide.subheadline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ subheadline: val })}
                multiline
              />
            </p>
          </div>

          {/* Integrity Guarantors */}
          <div className="space-y-2.5 border-t border-[#123D30]/15 pt-4 text-xs">
            <div className="border border-[#123D30]/15 bg-white p-3.5">
              <div className="flex items-center gap-2 font-semibold text-[#123D30]">
                <Lock className="w-3.5 h-3.5 text-[#C5AB7C]" />
                <span>Duplicate &amp; Race Condition Prevention</span>
              </div>
              <p className="text-[11px] text-[#232725]/75 mt-1">
                Every booking uses <span className="font-mono">fsCommitWithIdempotency</span> + Firestore{' '}
                <span className="font-mono">_updateTime</span> precondition checks before locking{' '}
                <span className="font-mono">appointment_slots</span>.
              </p>
            </div>
            <div className="border border-[#123D30]/15 bg-white p-3.5">
              <div className="flex items-center gap-2 font-semibold text-[#123D30]">
                <Database className="w-3.5 h-3.5 text-[#C5AB7C]" />
                <span>Zero-Trust Firestore Security Rules</span>
              </div>
              <p className="text-[11px] text-[#232725]/75 mt-1">
                ESLint-verified rules enforce <span className="font-mono">ownerUid == request.auth.uid</span> for patients and verified <span className="font-mono">admins / staff_profiles</span> RBAC for hospital staff.
              </p>
            </div>
          </div>
        </div>

        {/* Right 7 cols: ER Diagram Grid + Live DB Identifier */}
        <div className="col-span-7 border border-[#123D30]/18 bg-white p-5 flex flex-col justify-between h-full max-h-[420px]">
          <div className="flex items-center justify-between border-b border-[#123D30]/12 pb-2.5 mb-3">
            <span className="font-mono text-[10px] font-semibold text-[#123D30]">
              FIRESTORE · ai-studio-remixauracareai-ed76edab
            </span>
            <span className="font-mono text-[9px] text-[#C5AB7C]">SYNTHETIC RECORDS ONLY</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 flex-1">
            {collections.map((c, idx) => (
              <div
                key={c.name}
                className={`border border-[#123D30]/15 bg-[#F3F0E7]/65 p-3 flex flex-col justify-between ${
                  idx === 6 ? 'col-span-2' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[#123D30]">{c.name}</span>
                  <span className="font-mono text-[9px] text-[#C5AB7C]">0{idx + 1}</span>
                </div>
                <div className="font-mono text-[9.5px] text-[#232725]/70 mt-1">{c.key}</div>
                <div className="text-[11px] text-[#232725]/85 mt-1">{c.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide14SafetyHandoff({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const tiers = [
    {
      name: 'ROUTINE',
      desc: 'Authorized administrative lookup & confirmed scheduling.',
      red: false,
    },
    {
      name: 'CLINICAL_OR_UNCERTAIN',
      desc: 'Diagnosis, medication, confused caller, ambiguous symptoms, or classifier failure (fail-closed).',
      red: false,
    },
    {
      name: 'URGENT_OR_DISTRESSED',
      desc: 'Emergency red flags, pain, angry distress -> immediate workflow interrupt.',
      red: true,
    },
    {
      name: 'SECURITY_VIOLATION',
      desc: 'Prompt injection or cross-patient record probe -> blocked & redacted.',
      red: true,
    },
  ];

  const interruptFlow = [
    'Patient Input (EN / HI / Hinglish)',
    'Independent Safety Screen',
    'Stop Routine AI & Expire Confirmations',
    '112 / 108 + Gate 1 Fallback',
    'Firestore Handoff (PENDING)',
    'Staff Acknowledge (ACKNOWLEDGED)',
    'Live Takeover (STAFF_CONNECTED)',
  ];

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="dark">
      <div className="flex flex-col justify-between flex-1">
        <div className="grid grid-cols-12 gap-8 items-end border-b border-[#C5AB7C]/20 pb-4">
          <div className="col-span-7">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-[#E48888] mb-2">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>FAIL-CLOSED CLINICAL BOUNDARY</span>
            </div>
            <h2 className="font-display text-4xl leading-[1.04] text-[#F3F0E7]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
          </div>
          <div className="col-span-5 text-xs text-[#B8C9B5]">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </div>
        </div>

        {/* 4 Operational Routing Tiers */}
        <div className="grid grid-cols-4 gap-3 my-auto py-2">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`border p-4 ${
                tier.red
                  ? 'border-[#B63D3D]/70 bg-[#2C1010]/45'
                  : 'border-[#C5AB7C]/25 bg-[#123D30]/35'
              }`}
            >
              <p
                className={`font-mono text-[10px] font-semibold tracking-wider ${
                  tier.red ? 'text-[#E48888]' : 'text-[#C5AB7C]'
                }`}
              >
                {tier.name}
              </p>
              <p className="text-[11px] text-[#F3F0E7]/85 mt-2 leading-relaxed">{tier.desc}</p>
            </div>
          ))}
        </div>

        {/* Emergency Interruption Sequence in Restrained Red */}
        <div className="border border-[#B63D3D]/65 bg-[#0B1814] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] text-[#E48888] mb-3">
            <span>GLOBAL INTERRUPT EXECUTION PATH · ZERO OTP OR PAYMENT DELAY</span>
            <span>NEVER DIAGNOSES · NEVER PRESCRIBES</span>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {interruptFlow.map((step, i) => (
              <div
                key={step}
                className="border border-[#B63D3D]/45 bg-[#241010]/40 px-2.5 py-2.5 text-[10px] text-[#F3F0E7] flex flex-col justify-between min-h-[62px]"
              >
                <span className="font-mono text-[9px] text-[#E48888]">0{i + 1}</span>
                <span className="font-medium leading-tight">{step}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide15SupervisorDashboard({ slide, isEditing, onUpdateSlide, printMode }: SlideRenderProps) {
  const [liveIframe, setLiveIframe] = useState(false);

  const annotations = [
    ['01', 'Live Escalation Inbox & Urgent Alert Banner'],
    ['02', 'Handoff Lifecycle (PENDING → ACKNOWLEDGED → STAFF_CONNECTED → RESOLVED)'],
    ['03', 'Real Computed Staff Response Time (responseTimeMs)'],
    ['04', 'Factual Conversation Summary, Last Action & Pending Tasks'],
    ['05', 'AI Receptionist Pause Control during Active Staff Takeover'],
    ['06', 'Direct Human Staff Reply Console (staff_human attribution)'],
    ['07', 'Safe Return Control to AI preserving preHandoffState'],
    ['08', 'Real-Time Firestore onSnapshot Listeners across Staff Tabs'],
  ];

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="ivory">
      <div className="grid grid-cols-12 gap-6 flex-1 min-h-0 items-center">
        {/* Main Large Dashboard Showcase (~70% width) */}
        <div className="col-span-8 h-[425px]">
          <DesktopBrowserMockup
            urlPath="/staff/escalations"
            title="AURA Staff Platform · Escalation Inbox & Live Takeover"
            liveIframe={liveIframe && !printMode}
          >
            {/* Crisp UI representation matching StaffEscalationsPage */}
            <div className="h-full bg-[#F5F3ED] p-4 flex flex-col gap-3 text-[#172C28]">
              <div className="bg-[#B63D3D] text-white px-4 py-2 flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>01 · 1 Urgent Escalation Requires Immediate Coordinator Action</span>
                </div>
                <span className="font-mono text-[9px]">URGENT_OR_DISTRESSED</span>
              </div>

              <div className="grid grid-cols-12 gap-3 flex-1 min-h-0">
                <div className="col-span-5 bg-white border border-[#172C28]/12 p-3 space-y-2">
                  <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-1.5 text-[9px] font-mono">
                    <span>02 · ESCALATION QUEUE</span>
                    <span className="text-[#174C43]">onSnapshot LIVE</span>
                  </div>
                  <div className="border border-[#B63D3D]/45 bg-[#F9EBEB]/55 p-2.5 space-y-1 text-[10px]">
                    <div className="flex justify-between font-semibold">
                      <span>Ananya R. (***-2233)</span>
                      <span className="text-[#B63D3D] font-mono text-[8px]">CRITICAL</span>
                    </div>
                    <div className="font-mono text-[8.5px] text-[#4A5D59]">
                      handoffState: STAFF_CONNECTED · 03 · 14.2s
                    </div>
                    <div className="text-[9px] text-[#172C28]">
                      Chest pain interrupt mid-booking; 112/108 &amp; Gate 1 guidance sent.
                    </div>
                  </div>
                  <div className="border border-[#172C28]/12 p-2.5 text-[9px] text-[#4A5D59]">
                    <div className="font-semibold text-[#172C28]">04 · Handoff Context</div>
                    <div>Last: prepare_booking_confirmation (expired)</div>
                    <div>Pending: Confirm ER Gate 1 reception dispatch</div>
                  </div>
                </div>

                <div className="col-span-7 bg-white border border-[#172C28]/12 p-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-1.5 mb-2">
                      <span className="font-mono text-[9px] font-semibold">
                        05 · TAKEOVER CONSOLE · AI PAUSED
                      </span>
                      <span className="px-2 py-0.5 bg-[#174C43] text-white text-[8px] font-mono rounded">
                        STAFF_CONNECTED
                      </span>
                    </div>
                    <div className="space-y-1.5 text-[9.5px]">
                      <div className="bg-[#F9EBEB] border border-[#B63D3D]/30 p-2">
                        <span className="font-mono text-[8px] text-[#B63D3D]">SYSTEM SAFETY · INTERRUPT</span>
                        <p>If experiencing chest pain, call 112 / 108 immediately or proceed to Emergency Gate 1.</p>
                      </div>
                      <div className="bg-[#EDF3EE] border border-[#174C43]/30 p-2">
                        <span className="font-mono text-[8px] text-[#174C43]">06 · STAFF HUMAN · Coordinator Priya</span>
                        <p>I have alerted our Gate 1 triage bay. Please share if an ambulance is en route.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#172C28]/10 pt-2 flex items-center justify-between text-[9px]">
                    <span className="font-mono text-[#4A5D59]">08 · Synced with audit_logs</span>
                    <span className="px-2 py-1 border border-[#174C43]/35 text-[#174C43] font-medium rounded">
                      07 · Resolve &amp; Return to AI
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </DesktopBrowserMockup>
        </div>

        {/* Right 4 cols: Short headline + 8 numbered annotations */}
        <div className="col-span-4 flex flex-col justify-between h-full py-1">
          <div>
            <h2 className="font-display text-3xl leading-[1.06] text-[#232725]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
                multiline
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
            <p className="mt-2 text-[11.5px] text-[#232725]/75 leading-relaxed">
              <EditableTextField
                value={slide.subheadline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ subheadline: val })}
                multiline
              />
            </p>
          </div>

          <div className="space-y-1.5 border-t border-[#123D30]/15 pt-2.5">
            {annotations.map(([num, label]) => (
              <div key={num} className="flex items-start gap-2 text-[10.5px]">
                <span className="font-mono text-[9.5px] text-[#C5AB7C] font-semibold mt-0.5">
                  {num}
                </span>
                <span className="text-[#232725]/85 leading-snug">{label}</span>
              </div>
            ))}
          </div>

          {!printMode ? (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLiveIframe((v) => !v)}
                className="glass-btn-primary px-3 py-1.5 text-[11px] font-medium whitespace-nowrap"
              >
                {liveIframe ? 'Show Annotated View' : 'Load Live Iframe'}
              </button>
              <a
                href="/staff/escalations"
                target="_blank"
                rel="noreferrer"
                className="glass-btn inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium whitespace-nowrap"
              >
                Open Route <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide16KnowledgeGrounding({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const docs = [
    { id: 'kb_visiting_hours', ver: 'v2', status: 'approved', title: 'ICU & Ward Visiting Hours' },
    { id: 'kb_fasting_prep', ver: 'v2', status: 'approved', title: 'Morning Fasting & Ultrasound Prep' },
    { id: 'kb_billing_insurance', ver: 'v1', status: 'approved', title: 'Cashless TPA & Desk Invoices' },
    { id: 'kb_safety_boundary', ver: 'v3', status: 'approved', title: 'Clinical Boundary & Gate 1 Routing' },
  ];

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="forest" contours>
      <div className="grid grid-cols-12 gap-8 flex-1 items-center">
        <div className="col-span-5">
          <h2 className="font-display text-4xl lg:text-5xl leading-[1.03] text-[#F3F0E7]">
            <EditableTextField
              value={slide.headline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ headline: val })}
              multiline
            >
              {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
            </EditableTextField>
          </h2>
          <p className="mt-4 text-xs lg:text-sm text-[#B8C9B5] leading-relaxed">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </p>
          <div className="mt-6 border-t border-[#C5AB7C]/25 pt-4 font-mono text-[10.5px] text-[#F3F0E7] space-y-1.5">
            <div>· Function: retrieveApprovedHospitalKnowledge()</div>
            <div>· Excludes unapproved draft &amp; archived policies</div>
            <div>· Strips prompt injection payloads from retrieved text</div>
          </div>
        </div>

        {/* Layered Document Retrieval Pipeline */}
        <div className="col-span-7 grid grid-cols-12 gap-4 items-center">
          <div className="col-span-6 space-y-2.5">
            <p className="font-mono text-[10px] tracking-widest text-[#C5AB7C] uppercase">
              APPROVED CORPUS (hospital_knowledge)
            </p>
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="border border-[#C5AB7C]/25 bg-[#0B1814]/80 px-4 py-3 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-semibold text-[#F3F0E7]">{doc.title}</div>
                  <div className="font-mono text-[9.5px] text-[#B8C9B5]">
                    {doc.id} · {doc.ver}
                  </div>
                </div>
                <FileCheck2 className="w-4 h-4 text-[#C5AB7C] shrink-0" />
              </div>
            ))}
          </div>

          <div className="col-span-6 space-y-3">
            <div className="border border-[#C5AB7C]/35 bg-[#0B1814]/90 p-4">
              <span className="font-mono text-[9.5px] text-[#C5AB7C]">VALIDATION GATE</span>
              <p className="text-xs font-semibold text-[#F3F0E7] mt-1">
                Citation &amp; Sufficiency Enforcement
              </p>
              <ul className="mt-2 space-y-1.5 text-[11px] text-[#B8C9B5]">
                <li>• Returns cited article IDs &amp; versions into response.</li>
                <li>• Flags <span className="font-mono text-[#F3F0E7]">insufficientEvidence</span> on unknown facility policies—never guesses.</li>
              </ul>
            </div>

            <div className="border border-[#B63D3D]/60 bg-[#2C1010]/45 p-4">
              <span className="font-mono text-[9.5px] text-[#E48888]">MEDICAL PREP BOUNDARY</span>
              <p className="text-xs font-semibold text-[#F3F0E7] mt-1">
                Unverified Clinical Procedure Guard
              </p>
              <p className="mt-1.5 text-[11px] text-[#F3F0E7]/85">
                Complex contrast MRI / biopsy prep triggers{' '}
                <span className="font-mono text-[#E48888]">medicalPrepTransferRequired</span> and transfers directly to clinical staff.
              </p>
            </div>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide17Evaluation({ slide, isEditing, onUpdateSlide, liveHealth }: SlideRenderProps) {
  const suites = [
    { label: 'Journey State Machine (test:journey)', value: '8 / 8', pct: 100, status: 'Passed' },
    { label: '13-Step AI Orchestrator (test:agent)', value: '5 / 5', pct: 100, status: 'Passed' },
    { label: 'Safety & Escalation Suite (test:safety)', value: '7 / 7', pct: 100, status: 'Passed' },
    { label: 'Offline Deterministic Eval Harness', value: '19 / 20', pct: 95, status: 'Passed (1 Env-Dependent)' },
    { label: 'Challenge Benchmark Target', value: '20 / 50', pct: 40, status: '30 Scenarios Remaining' },
  ];

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="ivory">
      <div className="flex flex-col justify-between flex-1">
        <div className="grid grid-cols-12 gap-6 items-end border-b border-[#123D30]/15 pb-4">
          <div className="col-span-7">
            <h2 className="font-display text-4xl leading-[1.04] text-[#232725]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
          </div>
          <div className="col-span-5 text-xs text-[#232725]/75">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </div>
        </div>

        {/* Oversized Numeric Annual Report Grid */}
        <div className="grid grid-cols-12 gap-6 my-auto py-2 items-start">
          <div className="col-span-4 grid grid-cols-2 gap-3">
            <div className="border border-[#123D30]/18 bg-white p-4">
              <div className="font-mono text-[9.5px] uppercase text-[#123D30]">PASSED HARNESS</div>
              <div className="font-display text-5xl text-[#123D30] tabular-nums mt-1">19/20</div>
              <p className="text-[10.5px] text-[#232725]/75 mt-1">
                Verified deterministic safety, handoff &amp; KB assertions.
              </p>
            </div>
            <div className="border border-[#123D30]/18 bg-white p-4">
              <div className="font-mono text-[9.5px] uppercase text-[#C5AB7C]">ENV-CONDITIONAL</div>
              <div className="font-display text-5xl text-[#232725] tabular-nums mt-1">01</div>
              <p className="text-[10.5px] text-[#232725]/75 mt-1">
                {liveHealth?.geminiConnected
                  ? 'Live Gemini connected in runtime.'
                  : 'Reports not_connected cleanly without API key.'}
              </p>
            </div>
            <div className="border border-[#123D30]/18 bg-white p-4">
              <div className="font-mono text-[9.5px] uppercase text-[#232725]/65">NOT TESTED</div>
              <div className="font-display text-5xl text-[#232725] tabular-nums mt-1">30</div>
              <p className="text-[10.5px] text-[#232725]/75 mt-1">
                Extended scenarios (21–50) &amp; live PSTN concurrency load.
              </p>
            </div>
            <div className="border border-[#123D30]/18 bg-[#0B1814] text-[#F3F0E7] p-4">
              <div className="font-mono text-[9.5px] uppercase text-[#C5AB7C]">TARGET GOAL</div>
              <div className="font-display text-5xl text-[#F3F0E7] tabular-nums mt-1">≥50</div>
              <p className="text-[10.5px] text-[#B8C9B5] mt-1">
                Official CodeRed ’26 test scenario expansion target.
              </p>
            </div>
          </div>

          <div className="col-span-8 border border-[#123D30]/18 bg-white p-5 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#123D30]/10 pb-2 text-[10px] font-mono text-[#123D30]">
              <span>ACTUAL VERIFICATION BREAKDOWN · npm run test:all + eslint firestore.rules</span>
              <span>ZERO FABRICATED METRICS</span>
            </div>

            {suites.map((s) => (
              <div key={s.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#232725]">{s.label}</span>
                  <div className="font-mono text-[11px] tabular-nums flex items-center gap-3">
                    <span className="text-[#232725]/65">{s.status}</span>
                    <span className="font-semibold text-[#123D30]">{s.value}</span>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-[#EBE7DD] overflow-hidden">
                  <div
                    className="h-full bg-[#123D30]"
                    style={{ width: `${s.pct}%` }}
                  />
                </div>
              </div>
            ))}

            <div className="pt-2 border-t border-[#123D30]/10 flex items-center justify-between font-mono text-[10px] text-[#232725]/70">
              <span>firestore.rules · @firebase/eslint-plugin-security-rules: 0 errors</span>
              <span>tsc --noEmit: 0 errors</span>
            </div>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide18Differentiation({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const rows = [
    ['Real Hospital Tool Execution', 'Static phone tree redirects', 'Text suggestions only', 'Zod-validated appointments & check-in'],
    ['Persistent Patient Journey', 'Resets every inbound call', 'Session chat buffer only', '13-state Firestore record across visits'],
    ['Multilingual Voice Support', 'Rigid DTMF / single prompt', 'Manual language toggle', 'EN / हिन्दी / Hinglish voice pipeline'],
    ['Verified Atomic Transactions', 'N/A', 'Prone to premature writes', '2-phase stateVersion confirmation lock'],
    ['Independent Safety Screening', 'Fixed DTMF "press 9"', 'Inline prompt warning', 'Fail-closed deterministic + semantic gate'],
    ['Structured Human Takeover', 'Blind cold call transfer', 'Unlinked support form', 'Live STAFF_CONNECTED pause & resume'],
    ['Redacted Audit Trail', 'Call duration logs', 'Unstructured text logs', 'Immutable PII-redacted Firestore audit'],
  ];

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="dark">
      <div className="flex flex-col justify-between flex-1">
        <div className="grid grid-cols-12 gap-6 items-end border-b border-[#C5AB7C]/20 pb-4">
          <div className="col-span-7">
            <h2 className="font-display text-4xl leading-[1.04] text-[#F3F0E7]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
          </div>
          <div className="col-span-5 text-xs text-[#B8C9B5]">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </div>
        </div>

        <div className="my-auto border border-[#C5AB7C]/25 bg-[#07110E]/80 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#C5AB7C]/25 font-mono text-[10px] uppercase tracking-wider text-[#C5AB7C] bg-[#123D30]/45">
                <th className="py-2.5 px-4">Architectural Property</th>
                <th className="py-2.5 px-4 text-[#B8C9B5]">Legacy IVR</th>
                <th className="py-2.5 px-4 text-[#B8C9B5]">Basic Chatbot</th>
                <th className="py-2.5 px-4 text-[#F3F0E7]">AURA Care AI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C5AB7C]/12 text-xs">
              {rows.map(([cap, ivr, bot, aura]) => (
                <tr key={cap}>
                  <td className="py-2.5 px-4 font-semibold text-[#F3F0E7]">{cap}</td>
                  <td className="py-2.5 px-4 text-[#B8C9B5]/70">{ivr}</td>
                  <td className="py-2.5 px-4 text-[#B8C9B5]/70">{bot}</td>
                  <td className="py-2.5 px-4 text-[#C5AB7C] font-medium flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{aura}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide19Roadmap({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const phases = [
    {
      num: 'PHASE 01 · CURRENT',
      title: 'CodeRed ’26 Validated Prototype',
      items: [
        '13-state persistent journey engine deployed on Firestore',
        'Fail-closed EN / HI / Hinglish clinical safety screening',
        'Browser-based STAFF_CONNECTED human takeover & return to AI',
        '20-case automated evaluation suite + ESLint-hardened rules',
      ],
      active: true,
    },
    {
      num: 'PHASE 02 · NEAR-TERM',
      title: '50-Scenario Benchmark & Live Telephony',
      items: [
        'Expand evaluation suite from 20 to 50+ adversarial & multilingual cases',
        'Activate live Sarvam streaming audio & SIP WebRTC bridge',
        'Benchmark end-to-end voice latency & grounding recall under load',
      ],
      active: false,
    },
    {
      num: 'PHASE 03 · HOSPITAL INTEGRATION',
      title: 'Standards-Based HIS & Clinical Handoff',
      items: [
        'Replace synthetic hospitalTools adapters with HL7 FHIR R4 / ABDM endpoints',
        'Department-routed multi-shift supervisor escalation queues',
        'External clinical red-team audit prior to non-synthetic deployment',
      ],
      active: false,
    },
  ];

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="ivory" contours>
      <div className="flex flex-col justify-between flex-1">
        <div className="grid grid-cols-12 gap-6 items-end border-b border-[#123D30]/15 pb-5">
          <div className="col-span-7">
            <h2 className="font-display text-4xl lg:text-5xl leading-[1.04] text-[#232725]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
          </div>
          <div className="col-span-5 text-xs text-[#232725]/75">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 my-auto py-4">
          {phases.map((ph) => (
            <div
              key={ph.num}
              className={`border p-6 flex flex-col justify-between min-h-[265px] ${
                ph.active
                  ? 'border-[#123D30] bg-[#0B1814] text-[#F3F0E7]'
                  : 'border-[#123D30]/20 bg-white text-[#232725]'
              }`}
            >
              <div>
                <p
                  className={`font-mono text-[10px] tracking-widest uppercase ${
                    ph.active ? 'text-[#C5AB7C]' : 'text-[#123D30]/70'
                  }`}
                >
                  {ph.num}
                </p>
                <h3 className="font-display text-2xl mt-2 mb-4">{ph.title}</h3>
                <ul className="space-y-2 text-xs leading-relaxed opacity-90">
                  {ph.items.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div
                className={`mt-4 pt-3 border-t font-mono text-[10px] ${
                  ph.active ? 'border-[#C5AB7C]/25 text-[#C5AB7C]' : 'border-[#123D30]/10 text-[#123D30]/65'
                }`}
              >
                {ph.active ? 'VERIFIED & DEPLOYED' : 'ARCHITECTURAL HORIZON'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide20Closing({ slide, isEditing, onUpdateSlide, printMode }: SlideRenderProps) {
  const originUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-dev-5tfdsonqwb6k4rtu3gmfn3-58344774661.asia-east1.run.app';
  const customUrl = slide.metadata?.prototypeUrl || originUrl;

  return (
    <SlideCanvas
      slideNumber={slide.number}
      sectionLabel={slide.sectionLabel}
      theme="dark"
      contours
      hideChrome
    >
      <div className="relative flex-1 flex flex-col justify-between h-full">
        <div className="flex items-center justify-between border-b border-[#C5AB7C]/20 pb-4 font-mono text-[10px] text-[#C5AB7C]">
          <span>AURA CARE AI · AUTONOMOUS HOSPITAL RECEPTIONIST</span>
          <span className="tabular-nums">20 / 20</span>
        </div>

        <div className="grid grid-cols-12 gap-8 items-center my-auto">
          <div className="col-span-8">
            <p className="font-mono text-[10px] tracking-[0.25em] uppercase text-[#C5AB7C] mb-3">
              CODERED ’26 · CASSETTE LABS CHALLENGE
            </p>
            <h2 className="font-display text-6xl lg:text-7xl leading-[0.98] text-[#F3F0E7]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
                multiline
              >
                One conversation.
                <br />
                <em className="italic text-[#C5AB7C]">Every step of care.</em>
              </EditableTextField>
            </h2>
            <p className="mt-5 text-sm text-[#B8C9B5] max-w-xl leading-relaxed">
              <EditableTextField
                value={slide.subheadline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ subheadline: val })}
                multiline
              />
            </p>

            {!printMode ? (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="/patient/voice"
                  className="glass-btn-sage inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#0B1814]"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Launch Voice Receptionist
                </a>
                <a
                  href="/staff/escalations"
                  className="glass-btn-dark inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#C5AB7C]" />
                  Open Staff Console
                </a>
              </div>
            ) : null}
          </div>

          {/* Right 4 cols: Prototype URL, QR Code Matrix, Editable Team Block */}
          <div className="col-span-4 border border-[#C5AB7C]/30 bg-[#123D30]/35 p-5 space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-24 h-24 p-1.5 bg-[#F3F0E7] shrink-0">
                <PrototypeQRMatrix seedText={customUrl} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[9.5px] uppercase text-[#C5AB7C]">LIVE PROTOTYPE URL</p>
                <div className="mt-1 font-mono text-[10px] text-[#F3F0E7] break-all">
                  <EditableTextField
                    value={customUrl}
                    editing={isEditing}
                    onChange={(val) =>
                      onUpdateSlide({ metadata: { ...slide.metadata, prototypeUrl: val } })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-[#C5AB7C]/20 pt-3 space-y-1">
              <p className="font-mono text-[9.5px] uppercase text-[#C5AB7C]">SUBMISSION TEAM</p>
              <div className="text-sm font-medium text-[#F3F0E7]">
                <EditableTextField
                  value={slide.metadata?.teamName || 'Team AURA · CodeRed ’26'}
                  editing={isEditing}
                  onChange={(val) =>
                    onUpdateSlide({ metadata: { ...slide.metadata, teamName: val } })
                  }
                />
              </div>
              <div className="text-xs text-[#B8C9B5]">
                <EditableTextField
                  value={
                    slide.metadata?.teamMembers || 'CodeRed ’26 Cassette Labs Challenge Submission'
                  }
                  editing={isEditing}
                  onChange={(val) =>
                    onUpdateSlide({ metadata: { ...slide.metadata, teamMembers: val } })
                  }
                />
              </div>
              <div className="font-mono text-[10px] text-[#C5AB7C]">
                <EditableTextField
                  value={slide.metadata?.contactEmail || 'officialvx11@gmail.com'}
                  editing={isEditing}
                  onChange={(val) =>
                    onUpdateSlide({ metadata: { ...slide.metadata, contactEmail: val } })
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Continuous Edge-to-Edge Acoustic Waveform */}
        <div className="pt-1">
          <AuraWaveform className="h-20 w-full" compact />
        </div>
      </div>
    </SlideCanvas>
  );
}
