import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Database,
  ExternalLink,
  Layers,
  Mic,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { SlideDefinition } from '../../data/presentationSlides';
import {
  AuraWaveform,
  DesktopBrowserMockup,
  EditableTextField,
  MobileDeviceMockup,
  SlideCanvas,
  renderStyledHeadline,
} from './SlideTexturesAndChrome';

export interface SlideRenderProps {
  slide: SlideDefinition;
  isEditing: boolean;
  onUpdateSlide: (patch: Partial<SlideDefinition>) => void;
  liveHealth?: {
    geminiModel?: string;
    geminiConnected?: boolean;
    sarvamConnected?: boolean;
    firestoreConnected?: boolean;
  };
  printMode?: boolean;
}

export function Slide01Cover({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  return (
    <SlideCanvas
      slideNumber={slide.number}
      sectionLabel={slide.sectionLabel}
      theme={slide.theme}
      contours
      hideChrome
    >
      <div className="relative flex-1 flex flex-col justify-between h-full">
        {/* Top Editorial Metadata Strip */}
        <div className="flex items-start justify-between border-b border-[#C5AB7C]/20 pb-4">
          <div className="font-mono text-[10px] tracking-[0.22em] text-[#B8C9B5] uppercase leading-relaxed">
            <EditableTextField
              value={slide.metadata?.challenge || "CODERED '26 · CASSETTE LABS CHALLENGE"}
              editing={isEditing}
              onChange={(val) =>
                onUpdateSlide({ metadata: { ...slide.metadata, challenge: val } })
              }
            />
            <br />
            <span className="text-[#C5AB7C]">
              <EditableTextField
                value={slide.metadata?.subtitleTag || 'AUTONOMOUS HOSPITAL OPERATIONS'}
                editing={isEditing}
                onChange={(val) =>
                  onUpdateSlide({ metadata: { ...slide.metadata, subtitleTag: val } })
                }
              />
            </span>
          </div>
          <div className="text-right font-mono text-[11px] tabular-nums text-[#C5AB7C]">
            01 / 20
          </div>
        </div>

        {/* Center-Left Monumental Wordmark + Acoustic Studio Detail */}
        <div className="grid grid-cols-12 gap-8 items-center my-auto py-4">
          <div className="col-span-7 relative z-10">
            <p className="font-mono text-[11px] tracking-[0.25em] uppercase text-[#C5AB7C] mb-3">
              VOICE-FIRST HOSPITAL ARCHITECTURE
            </p>
            <div className="font-display text-7xl lg:text-[92px] leading-[0.9] tracking-tight text-[#F3F0E7]">
              AURA{' '}
              <span className="italic font-normal text-[#C5AB7C] text-5xl lg:text-6xl align-baseline ml-1">
                Care AI
              </span>
            </div>
            <div className="mt-5 text-xl lg:text-2xl font-light text-[#B8C9B5] tracking-tight">
              <EditableTextField
                value={slide.headlineItalicPart || 'The Autonomous Hospital Receptionist'}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headlineItalicPart: val })}
              />
            </div>
            <div className="mt-6 pt-5 border-t border-[#C5AB7C]/20 max-w-md">
              <p className="font-display italic text-2xl text-[#F3F0E7]">
                <EditableTextField
                  value={slide.subheadline}
                  editing={isEditing}
                  onChange={(val) => onUpdateSlide({ subheadline: val })}
                />
              </p>
            </div>
          </div>

          <div className="col-span-5 relative flex items-center justify-end">
            <div className="relative w-full aspect-[16/10] border border-[#C5AB7C]/25 overflow-hidden bg-[#123D30]/35">
              <img
                src="/src/assets/images/slide_acoustic_reception_object_1797015168545.jpg"
                alt="Architectural obsidian and brushed champagne voice reception hub"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-85"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(120deg, rgba(11,24,20,0.82) 0%, rgba(11,24,20,0.12) 55%, rgba(11,24,20,0.5) 100%)',
                }}
              />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[9px] font-mono text-[#C5AB7C]/90 tracking-widest uppercase">
                <span>EN · HI · HINGLISH</span>
                <span>SYNTHETIC PROTOTYPE</span>
              </div>
            </div>
          </div>
        </div>

        {/* Continuous Harmonic Audio Waveform */}
        <div className="pt-2">
          <AuraWaveform className="h-24 w-full" />
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide02Problem({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const nodes = [
    { id: '01', label: 'IVR Phone Tree', issue: 'Static DTMF dead-ends' },
    { id: '02', label: 'Intake Clipboard', issue: 'Repeated identity capture' },
    { id: '03', label: 'Scheduling Desk', issue: 'No preparation verification' },
    { id: '04', label: 'TPA & Billing', issue: 'Siloed queue & status lookups' },
    { id: '05', label: 'Urgent Callers', issue: 'Queued behind routine traffic' },
  ];

  return (
    <SlideCanvas
      slideNumber={slide.number}
      sectionLabel={slide.sectionLabel}
      theme="dark"
    >
      {/* Full-bleed Monochrome Forest-Green Graded Photography */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <img
          src="/src/assets/images/slide_hospital_reception_editorial_1797015167672.jpg"
          alt="Calm architectural hospital reception corridor with natural daylight"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover grayscale contrast-115 opacity-45"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(95deg, rgba(11,24,20,0.96) 0%, rgba(11,24,20,0.82) 52%, rgba(18,61,48,0.68) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 grid grid-cols-12 gap-8 flex-1 items-center">
        <div className="col-span-7 pr-4">
          <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#C5AB7C] mb-4">
            FRAGMENTATION AUDIT
          </p>
          <h2 className="font-display text-5xl lg:text-6xl leading-[1.02] text-[#F3F0E7] tracking-tight">
            <EditableTextField
              value={slide.headline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ headline: val })}
              multiline
            >
              Healthcare is connected.
              <br />
              The patient journey <em className="italic text-[#C5AB7C]">isn&apos;t.</em>
            </EditableTextField>
          </h2>
          <p className="mt-6 text-sm lg:text-base text-[#B8C9B5] leading-relaxed max-w-xl">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </p>
        </div>

        {/* Disconnected Hospital Workflow Nodes */}
        <div className="col-span-5 flex flex-col justify-center">
          <div className="border-t border-[#C5AB7C]/25 pt-4 space-y-3">
            <div className="flex items-center justify-between font-mono text-[10px] tracking-widest uppercase text-[#C5AB7C] mb-2">
              <span>DISCONNECTED WORKFLOW NODES</span>
              <span className="text-[#B63D3D]">UNSYNCED</span>
            </div>
            {nodes.map((node, i) => (
              <div key={node.id} className="relative">
                <div className="flex items-center justify-between border border-[#B8C9B5]/20 bg-[#0B1814]/80 px-4 py-2.5 backdrop-blur-sm">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] text-[#C5AB7C] tabular-nums">
                      {node.id}
                    </span>
                    <span className="text-sm font-medium text-[#F3F0E7]">{node.label}</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#B8C9B5]/80">{node.issue}</span>
                </div>
                {i < nodes.length - 1 ? (
                  <div className="flex items-center justify-center py-0.5">
                    <span className="font-mono text-[9px] tracking-[0.3em] text-[#B63D3D]/80">
                      - - × - -
                    </span>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide03Solution({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const pillars = ['UNDERSTAND.', 'REMEMBER.', 'ACT.', 'ESCALATE.'];
  const spokes = [
    { label: 'Patients', sub: 'Voice · Portal', angle: -150 },
    { label: 'Hospital Reception', sub: 'Front-Desk Queue', angle: -90 },
    { label: 'Appointment Systems', sub: 'Atomic Slot Locks', angle: -30 },
    { label: 'Hospital Records', sub: 'Synthetic Firestore', angle: 30 },
    { label: 'Approved Knowledge', sub: 'Cited Policies', angle: 90 },
    { label: 'Human Staff', sub: 'Live Takeover', angle: 150 },
  ];

  return (
    <SlideCanvas
      slideNumber={slide.number}
      sectionLabel={slide.sectionLabel}
      theme="ivory"
      contours
    >
      <div className="grid grid-cols-12 gap-8 flex-1 items-center">
        {/* Left 5 cols: Editorial manifesto words */}
        <div className="col-span-5 flex flex-col justify-between h-full py-2">
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-[#123D30]/75 mb-2">
              THE UNIFIED RECEPTION ARCHITECTURE
            </p>
            <h2 className="font-display text-3xl lg:text-4xl leading-[1.06] text-[#232725]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
                multiline
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
          </div>

          <div className="my-auto py-4 divide-y divide-[#123D30]/14 border-y border-[#123D30]/14">
            {pillars.map((word, idx) => (
              <div key={word} className="py-2 flex items-baseline justify-between">
                <span
                  className={`font-display text-3xl lg:text-4xl tracking-tight ${
                    idx % 2 === 1 ? 'italic text-[#123D30]' : 'text-[#232725]'
                  }`}
                >
                  {word}
                </span>
                <span className="font-mono text-[10px] text-[#C5AB7C] tabular-nums">
                  0{idx + 1}
                </span>
              </div>
            ))}
          </div>

          <p className="text-xs lg:text-sm text-[#232725]/80 leading-relaxed">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </p>
        </div>

        {/* Right 7 cols: Hub-and-Spoke Architectural Schematic */}
        <div className="col-span-7 flex items-center justify-center h-full">
          <div className="relative w-full max-w-[540px] aspect-[4/3] border border-[#123D30]/15 bg-white/55 p-6">
            <svg viewBox="0 0 600 450" className="w-full h-full">
              {/* Concentric Blueprint Orbit Rings */}
              <circle
                cx="300"
                cy="225"
                r="165"
                fill="none"
                stroke="#123D30"
                strokeOpacity="0.16"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
              <circle
                cx="300"
                cy="225"
                r="105"
                fill="none"
                stroke="#C5AB7C"
                strokeOpacity="0.45"
                strokeWidth="0.9"
              />

              {/* Radial Connectors + Peripheral Nodes */}
              {spokes.map((s) => {
                const rad = (s.angle * Math.PI) / 180;
                const x2 = 300 + Math.cos(rad) * 185;
                const y2 = 225 + Math.sin(rad) * 145;
                const isHuman = s.label === 'Human Staff';
                return (
                  <g key={s.label}>
                    <line
                      x1="300"
                      y1="225"
                      x2={x2}
                      y2={y2}
                      stroke={isHuman ? '#B63D3D' : '#123D30'}
                      strokeOpacity={isHuman ? 0.65 : 0.32}
                      strokeWidth="1.2"
                      strokeDasharray={isHuman ? '4 3' : undefined}
                    />
                    <circle
                      cx={x2}
                      cy={y2}
                      r="4"
                      fill={isHuman ? '#B63D3D' : '#C5AB7C'}
                    />
                    <rect
                      x={x2 - 74}
                      y={y2 - 22}
                      width="148"
                      height="44"
                      rx="3"
                      fill="#F3F0E7"
                      stroke={isHuman ? '#B63D3D' : '#123D30'}
                      strokeOpacity={isHuman ? 0.55 : 0.25}
                      strokeWidth="1"
                    />
                    <text
                      x={x2}
                      y={y2 - 2}
                      textAnchor="middle"
                      fill="#232725"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="Manrope, sans-serif"
                    >
                      {s.label}
                    </text>
                    <text
                      x={x2}
                      y={y2 + 13}
                      textAnchor="middle"
                      fill={isHuman ? '#B63D3D' : '#123D30'}
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {s.sub}
                    </text>
                  </g>
                );
              })}

              {/* Central AURA Core */}
              <circle cx="300" cy="225" r="56" fill="#0B1814" stroke="#C5AB7C" strokeWidth="1.5" />
              <text
                x="300"
                y="222"
                textAnchor="middle"
                fill="#F3F0E7"
                fontSize="24"
                fontFamily="Instrument Serif, serif"
              >
                AURA
              </text>
              <text
                x="300"
                y="241"
                textAnchor="middle"
                fill="#C5AB7C"
                fontSize="8.5"
                letterSpacing="1.6"
                fontFamily="JetBrains Mono, monospace"
              >
                ORCHESTRATOR
              </text>
            </svg>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide04JourneyStateMachine({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const states = [
    { num: '01', name: 'NEW_CALL', desc: 'Voice intake' },
    { num: '02', name: 'VERIFICATION_PENDING', desc: 'Phone + DOB' },
    { num: '03', name: 'VERIFIED', desc: 'MRN bound' },
    { num: '04', name: 'INTAKE', desc: 'Admin summary' },
    { num: '05', name: 'SCHEDULING', desc: 'Slot search' },
    { num: '06', name: 'CONFIRMATION_PENDING', desc: 'Version locked' },
    { num: '07', name: 'APPOINTMENT_BOOKED', desc: 'Atomic commit' },
    { num: '08', name: 'PREPARATION', desc: 'Cited prep KB' },
    { num: '09', name: 'CHECKED_IN', desc: 'Wing routed' },
    { num: '10', name: 'QUEUE_ACTIVE', desc: 'Live token' },
    { num: '11', name: 'BILLING_INQUIRY', desc: 'TPA & reports' },
    { num: '12', name: 'FOLLOWUP_SCHEDULED', desc: 'Continuity' },
    { num: '13', name: 'COMPLETED', desc: 'Journey closed' },
  ];

  return (
    <SlideCanvas
      slideNumber={slide.number}
      sectionLabel={slide.sectionLabel}
      theme="forest"
      blueprintGrid
    >
      <div className="flex flex-col justify-between flex-1">
        <div className="grid grid-cols-12 gap-8 items-end border-b border-[#C5AB7C]/20 pb-5">
          <div className="col-span-7">
            <h2 className="font-display text-4xl lg:text-5xl leading-[1.04] text-[#F3F0E7]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
          </div>
          <div className="col-span-5">
            <p className="text-xs lg:text-sm text-[#B8C9B5] leading-relaxed">
              <EditableTextField
                value={slide.subheadline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ subheadline: val })}
                multiline
              />
            </p>
          </div>
        </div>

        {/* 13-State Linear Blueprint */}
        <div className="my-auto py-3">
          <div className="grid grid-cols-7 gap-2.5 mb-3">
            {states.slice(0, 7).map((st) => (
              <div
                key={st.name}
                className="border border-[#C5AB7C]/30 bg-[#0B1814]/65 px-3 py-3 flex flex-col justify-between min-h-[78px]"
              >
                <span className="font-mono text-[10px] text-[#C5AB7C] tabular-nums">{st.num}</span>
                <div>
                  <div className="font-mono text-[10px] font-medium text-[#F3F0E7] truncate">
                    {st.name}
                  </div>
                  <div className="text-[10px] text-[#B8C9B5]/80 mt-0.5">{st.desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-6 gap-2.5 pl-10">
            {states.slice(7).map((st) => (
              <div
                key={st.name}
                className="border border-[#B8C9B5]/25 bg-[#0B1814]/55 px-3 py-3 flex flex-col justify-between min-h-[78px]"
              >
                <span className="font-mono text-[10px] text-[#C5AB7C] tabular-nums">{st.num}</span>
                <div>
                  <div className="font-mono text-[10px] font-medium text-[#F3F0E7] truncate">
                    {st.name}
                  </div>
                  <div className="text-[10px] text-[#B8C9B5]/80 mt-0.5">{st.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Universal Safety Interrupt Bypass Strip */}
        <div className="border border-[#B63D3D]/55 bg-[#0B1814]/85 px-6 py-4 flex items-center justify-between gap-6">
          <div>
            <p className="font-mono text-[10px] tracking-widest uppercase text-[#E48888]">
              UNIVERSAL SAFETY INTERRUPT ARC · REACHABLE FROM ALL 13 STATES
            </p>
            <p className="text-xs text-[#F3F0E7]/90 mt-1">
              <span className="font-mono text-[#C5AB7C]">preHandoffState</span> is captured before entering{' '}
              <span className="font-mono">HUMAN_HANDOFF_PENDING</span> →{' '}
              <span className="font-mono">HUMAN_HANDOFF_ACKNOWLEDGED</span> →{' '}
              <span className="font-mono">STAFF_CONNECTED</span>, enabling clean post-resolution return.
            </p>
          </div>
          <div className="text-right font-mono text-[10px] text-[#C5AB7C] shrink-0">
            ENGINE · journeyEngine.ts
            <br />
            <span className="text-[#B8C9B5]">Optimistic stateVersion lock</span>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide05VoiceMultilingual({ slide, isEditing, onUpdateSlide, liveHealth }: SlideRenderProps) {
  const sarvamLabel = liveHealth?.sarvamConnected
    ? 'CONNECTED · Live Sarvam Streaming'
    : 'ADAPTER READY · Reports Not Connected cleanly if key absent';

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="ivory">
      <div className="grid grid-cols-12 gap-8 flex-1 items-center">
        {/* Left 60%: Hardware / Voice capture visual + numbered callouts */}
        <div className="col-span-7 flex flex-col gap-4 h-full justify-center">
          <div className="relative aspect-[16/9] border border-[#123D30]/18 overflow-hidden bg-[#0B1814]">
            <img
              src="/src/assets/images/slide_acoustic_reception_object_1797015168545.jpg"
              alt="Minimalist obsidian and brushed brass voice reception hardware"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1814]/80 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-[#F3F0E7]">
              <div>
                <p className="font-mono text-[10px] tracking-widest text-[#C5AB7C]">
                  VOICEPROVIDER ADAPTER · /api/voice/stt &amp; /tts
                </p>
                <p className="font-display text-2xl mt-0.5">Saarika v2 STT · Bulbul v2 TTS</p>
              </div>
              <span className="font-mono text-[10px] text-[#B8C9B5]">{sarvamLabel}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-[#123D30]/15 pt-3">
            <div>
              <span className="font-mono text-[10px] text-[#C5AB7C]">01 · AUDIO</span>
              <p className="text-xs font-semibold text-[#232725] mt-0.5">Web Audio RMS Envelope</p>
              <p className="text-[11px] text-[#232725]/70">Real microphone amplitude capture</p>
            </div>
            <div>
              <span className="font-mono text-[10px] text-[#C5AB7C]">02 · TRANSLATION</span>
              <p className="text-xs font-semibold text-[#232725] mt-0.5">Zero-Friction Fallback</p>
              <p className="text-[11px] text-[#232725]/70">Transparent browser fallback mode</p>
            </div>
            <div>
              <span className="font-mono text-[10px] text-[#C5AB7C]">03 · PARITY</span>
              <p className="text-xs font-semibold text-[#232725] mt-0.5">EN · हिन्दी · Hinglish</p>
              <p className="text-[11px] text-[#232725]/70">Mirrored clinical safety gates</p>
            </div>
          </div>
        </div>

        {/* Right 40%: Headline + Real Hinglish Conversation Example */}
        <div className="col-span-5 flex flex-col justify-between h-full py-2">
          <div>
            <h2 className="font-display text-4xl leading-[1.06] text-[#232725]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
                multiline
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
            <p className="mt-3 text-xs lg:text-sm text-[#232725]/75 leading-relaxed">
              <EditableTextField
                value={slide.subheadline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ subheadline: val })}
                multiline
              />
            </p>
          </div>

          <div className="border border-[#123D30]/15 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#123D30]/10 pb-2 text-[10px] font-mono text-[#123D30]">
              <span>ACTUAL TRANSCRIPT SAMPLE · MODE: en-hi</span>
              <Mic className="w-3.5 h-3.5 text-[#C5AB7C]" />
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#123D30]/65">
                  Patient (Hinglish)
                </span>
                <p className="mt-0.5 text-[#232725] font-medium">
                  &ldquo;Mujhe Cardiology department mein Dr. Arvind Mehta ke available slots bataiye.&rdquo;
                </p>
              </div>
              <div className="pt-2 border-t border-[#123D30]/10">
                <span className="font-mono text-[10px] uppercase text-[#C5AB7C]">
                  AURA Response + Grounded Tool Call
                </span>
                <p className="mt-0.5 text-[#232725]/85">
                  Calls <span className="font-mono text-[11px] text-[#123D30]">list_available_slots</span>,
                  returns tomorrow 10:00 AM &amp; 11:30 AM slots in Wing B, and requests confirmation before booking.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide06VerificationMemory({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="dark" blueprintGrid>
      <div className="grid grid-cols-12 gap-10 flex-1 items-center">
        <div className="col-span-5">
          <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#C5AB7C] mb-3">
            PERSISTENT IDENTITY LAYER
          </p>
          <h2 className="font-display text-5xl leading-[1.02] text-[#F3F0E7]">
            <EditableTextField
              value={slide.headline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ headline: val })}
              multiline
            >
              {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
            </EditableTextField>
          </h2>
          <p className="mt-5 text-sm text-[#B8C9B5] leading-relaxed">
            <EditableTextField
              value={slide.subheadline}
              editing={isEditing}
              onChange={(val) => onUpdateSlide({ subheadline: val })}
              multiline
            />
          </p>
          <div className="mt-6 pt-5 border-t border-[#C5AB7C]/20 space-y-2 text-xs font-mono text-[#B8C9B5]">
            <div>· POST /api/hospital/patients/verify</div>
            <div>· POST /api/hospital/patients/register</div>
            <div>· summarizeKnownAndMissingInfo(journey)</div>
          </div>
        </div>

        <div className="col-span-7 grid grid-cols-2 gap-5">
          <div className="border border-[#C5AB7C]/25 bg-[#123D30]/45 p-6">
            <UserCheck className="w-5 h-5 text-[#C5AB7C] mb-4" />
            <p className="font-mono text-[10px] tracking-widest text-[#C5AB7C] uppercase">
              01 · VERIFICATION SESSION
            </p>
            <h3 className="font-display text-2xl text-[#F3F0E7] mt-1 mb-3">
              Synthetic Identity Binding
            </h3>
            <ul className="space-y-2 text-xs text-[#B8C9B5] leading-relaxed">
              <li>• Matches synthetic phone + date of birth with explicit demo OTP disclosure.</li>
              <li>• Prevents duplicate profiles by normalizing phone suffix before registration.</li>
              <li>• Writes time-bounded record in <span className="font-mono text-[#F3F0E7]">verification_sessions</span>.</li>
            </ul>
          </div>

          <div className="border border-[#C5AB7C]/25 bg-[#0B1814]/85 p-6">
            <Database className="w-5 h-5 text-[#C5AB7C] mb-4" />
            <p className="font-mono text-[10px] tracking-widest text-[#C5AB7C] uppercase">
              02 · CONTEXT INJECTION
            </p>
            <h3 className="font-display text-2xl text-[#F3F0E7] mt-1 mb-3">
              Non-Repetition Guarantee
            </h3>
            <div className="bg-[#123D30]/40 border border-[#C5AB7C]/20 p-3 font-mono text-[10px] text-[#F3F0E7] space-y-1">
              <div className="text-[#C5AB7C]">verifiedAdministrativeInfo:</div>
              <div>fullName: &quot;Rohan Deshmukh&quot;</div>
              <div>mrn: &quot;AURA-SYN-1042&quot;</div>
              <div>phoneRedacted: &quot;***-4410&quot;</div>
              <div>dobVerified: true  // never re-asked</div>
            </div>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide07DemoBooking({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="ivory">
      <div className="flex flex-col justify-between flex-1">
        <div className="grid grid-cols-12 gap-6 items-end border-b border-[#123D30]/14 pb-4">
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

        {/* 3 Synchronized Columns */}
        <div className="grid grid-cols-12 gap-4 my-auto py-2 items-stretch">
          {/* Column 01 */}
          <div className="col-span-4 border border-[#123D30]/18 bg-white p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[#C5AB7C] mb-3">
                <span>01 · PATIENT INTERACTION</span>
                <Mic className="w-3.5 h-3.5 text-[#123D30]" />
              </div>
              <div className="space-y-3 text-xs">
                <div className="bg-[#F3F0E7] p-3 border border-[#123D30]/10">
                  <span className="font-mono text-[9px] text-[#123D30]/70 uppercase">Turn 1 · Patient</span>
                  <p className="mt-1 font-medium text-[#232725]">
                    &ldquo;Register me—Ananya Rao, 9820112233, DOB 1994-05-14—and book Cardiology with Dr. Arvind Mehta tomorrow 10 AM.&rdquo;
                  </p>
                </div>
                <div className="bg-[#EDF3EE] p-3 border border-[#123D30]/15">
                  <span className="font-mono text-[9px] text-[#123D30] uppercase">Turn 2 · Explicit Consent</span>
                  <p className="mt-1 text-[#232725]">
                    &ldquo;Yes, please confirm the 10:00 AM Cardiology slot.&rdquo;
                  </p>
                </div>
              </div>
            </div>
            <span className="font-mono text-[10px] text-[#123D30]/65 pt-3 border-t border-[#123D30]/10">
              Channel: Voice / Portal · lang=en
            </span>
          </div>

          {/* Column 02 */}
          <div className="col-span-4 border border-[#123D30]/18 bg-[#0B1814] text-[#F3F0E7] p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[#C5AB7C] mb-3">
                <span>02 · AI ORCHESTRATION &amp; BACKEND</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
              <div className="font-mono text-[10.5px] space-y-2.5 leading-relaxed">
                <div className="border-b border-[#C5AB7C]/15 pb-2">
                  <span className="text-[#C5AB7C]">safetyTier:</span> ROUTINE
                </div>
                <div className="border-b border-[#C5AB7C]/15 pb-2">
                  <span className="text-[#C5AB7C]">1. register_patient()</span>
                  <div className="text-[#B8C9B5]">→ pat_ananya · VERIFIED</div>
                </div>
                <div className="border-b border-[#C5AB7C]/15 pb-2">
                  <span className="text-[#C5AB7C]">2. prepare_booking_confirmation()</span>
                  <div className="text-[#B8C9B5]">→ bound stateVersion &amp; TTL</div>
                </div>
                <div>
                  <span className="text-[#C5AB7C]">3. book_appointment()</span>
                  <div className="text-[#B8C9B5]">→ Zod + idempotencyKey</div>
                </div>
              </div>
            </div>
            <span className="font-mono text-[10px] text-[#C5AB7C]/80 pt-3 border-t border-[#C5AB7C]/15">
              Zero unconfirmed database writes
            </span>
          </div>

          {/* Column 03 */}
          <div className="col-span-4 border border-[#123D30]/18 bg-white p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[#123D30] mb-3">
                <span>03 · VERIFIED FIRESTORE OUTCOME</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#123D30]" />
              </div>
              <div className="font-mono text-[10px] bg-[#F3F0E7] border border-[#123D30]/12 p-3 space-y-1.5 text-[#232725]">
                <div><span className="text-[#123D30] font-semibold">appointments/apt_9f2a:</span> confirmed</div>
                <div><span className="text-[#123D30] font-semibold">appointment_slots/slot_101:</span> booked</div>
                <div><span className="text-[#123D30] font-semibold">action_confirmations:</span> consumed</div>
                <div><span className="text-[#123D30] font-semibold">patient_journeys.state:</span> APPOINTMENT_BOOKED</div>
                <div><span className="text-[#123D30] font-semibold">audit_logs:</span> APPOINTMENT_BOOKED</div>
              </div>
            </div>
            <span className="font-mono text-[10px] text-[#123D30] pt-3 border-t border-[#123D30]/10">
              Atomic batch commit · Staff overview updated
            </span>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide08DemoReschedule({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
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

        {/* Synchronized 3 Columns */}
        <div className="grid grid-cols-12 gap-4 my-auto py-2 items-stretch">
          <div className="col-span-4 border border-[#C5AB7C]/25 bg-[#123D30]/35 p-5 flex flex-col justify-between">
            <div>
              <span className="font-mono text-[10px] text-[#C5AB7C]">
                01 · NEW SESSION · HOURS LATER
              </span>
              <div className="mt-4 bg-[#0B1814]/80 border border-[#B8C9B5]/20 p-3.5 text-xs text-[#F3F0E7]">
                &ldquo;Hello again, I need to move tomorrow&apos;s Dr. Mehta appointment to 11:30 AM instead.&rdquo;
              </div>
              <p className="mt-3 text-[11px] text-[#B8C9B5] leading-relaxed">
                Patient returns on a fresh <span className="font-mono text-[#F3F0E7]">conversationId</span>.
                No name, DOB, or phone re-entry required after session verification binding.
              </p>
            </div>
            <span className="font-mono text-[10px] text-[#C5AB7C]/80 pt-3 border-t border-[#C5AB7C]/15">
              Cross-Session Persistence
            </span>
          </div>

          <div className="col-span-4 border border-[#C5AB7C]/25 bg-[#0B1814] p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[#C5AB7C] mb-3">
                <span>02 · RESUME &amp; ATOMIC SWAP</span>
                <RefreshCw className="w-3.5 h-3.5" />
              </div>
              <div className="font-mono text-[10.5px] space-y-2.5 text-[#B8C9B5]">
                <div>
                  <span className="text-[#F3F0E7]">resumePatientJourneyTool()</span>
                  <div className="text-[10px]">Reloads apt_9f2a + committed tx</div>
                </div>
                <div>
                  <span className="text-[#F3F0E7]">validateConfirmationCurrency()</span>
                  <div className="text-[10px]">Verifies stateVersion &amp; TTL</div>
                </div>
                <div>
                  <span className="text-[#C5AB7C]">rescheduleAppointmentTool()</span>
                  <div className="text-[10px]">Releases slot_101 · Claims slot_103</div>
                </div>
              </div>
            </div>
            <span className="font-mono text-[10px] text-[#B8C9B5] pt-3 border-t border-[#C5AB7C]/15">
              Zero double-booking race conditions
            </span>
          </div>

          <div className="col-span-4 border border-[#C5AB7C]/25 bg-[#123D30]/35 p-5 flex flex-col justify-between">
            <div>
              <span className="font-mono text-[10px] text-[#C5AB7C]">
                03 · UPDATED RECORDS
              </span>
              <div className="mt-4 font-mono text-[10px] bg-[#0B1814]/85 border border-[#C5AB7C]/20 p-3 space-y-1.5 text-[#F3F0E7]">
                <div>slot_101 (10:00 AM): available</div>
                <div className="text-[#C5AB7C]">slot_103 (11:30 AM): booked</div>
                <div>apt_9f2a.status: rescheduled</div>
                <div>patient_journeys.stateVersion: +1</div>
                <div>in_app_notifications: dispatched</div>
              </div>
            </div>
            <span className="font-mono text-[10px] text-[#C5AB7C]/80 pt-3 border-t border-[#C5AB7C]/15">
              previousCommittedTransaction preserved
            </span>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide09ProductShowcase({ slide, isEditing, onUpdateSlide, printMode }: SlideRenderProps) {
  const [livePreview, setLivePreview] = useState(false);

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="ivory">
      <div className="grid grid-cols-12 gap-6 flex-1 min-h-0 items-center">
        {/* Left 3 cols: Editorial Summary & 4 Callouts */}
        <div className="col-span-4 flex flex-col justify-between h-full py-1">
          <div>
            <h2 className="font-display text-3xl lg:text-4xl leading-[1.05] text-[#232725]">
              <EditableTextField
                value={slide.headline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ headline: val })}
                multiline
              >
                {renderStyledHeadline(slide.headline, slide.headlineItalicPart)}
              </EditableTextField>
            </h2>
            <p className="mt-2.5 text-xs text-[#232725]/75 leading-relaxed">
              <EditableTextField
                value={slide.subheadline}
                editing={isEditing}
                onChange={(val) => onUpdateSlide({ subheadline: val })}
                multiline
              />
            </p>
          </div>

          <div className="space-y-2 border-t border-[#123D30]/14 pt-3 text-xs">
            {[
              ['01', 'Live Web Audio RMS waveform & EN/HI/Hinglish selector'],
              ['02', 'Synchronized Transcript with tool citations & safety tier'],
              ['03', 'Bound Appointment Confirmation Card (no blind commits)'],
              ['04', 'Mobile Self-Service Portal synced via Firestore'],
            ].map(([n, text]) => (
              <div key={n} className="flex items-start gap-2.5">
                <span className="font-mono text-[10px] text-[#C5AB7C] font-semibold mt-0.5">
                  {n}
                </span>
                <span className="text-[11px] text-[#232725]/85 leading-snug">{text}</span>
              </div>
            ))}
          </div>

          {!printMode ? (
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLivePreview((v) => !v)}
                className="glass-btn-primary px-3 py-1.5 text-[11px] font-medium whitespace-nowrap"
              >
                {livePreview ? 'Show Annotated Mockup' : 'Load Live Iframe'}
              </button>
              <a
                href="/patient/voice"
                target="_blank"
                rel="noreferrer"
                className="glass-btn inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium whitespace-nowrap"
              >
                Open Route <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : null}
        </div>

        {/* Right 8 cols: Floating Desktop Browser + Overlapping Mobile Device Mockup */}
        <div className="col-span-8 relative h-[430px] flex items-center">
          <div className="w-[86%] h-[395px]">
            <DesktopBrowserMockup
              urlPath="/patient/voice"
              title="AURA Care AI · Voice Receptionist"
              liveIframe={livePreview && !printMode}
            >
              {/* Crisp Pixel-Accurate Replica of VoiceReceptionistPage */}
              <div className="h-full bg-[#F5F3ED] p-4 grid grid-cols-12 gap-3 text-[#172C28]">
                <div className="col-span-8 flex flex-col justify-between bg-white border border-[#172C28]/12 p-3.5">
                  <div className="flex items-center justify-between border-b border-[#172C28]/10 pb-2">
                    <div>
                      <p className="font-mono text-[8px] uppercase text-[#4A5D59]">
                        Patient Portal · Voice Receptionist
                      </p>
                      <p className="font-display text-lg leading-tight">
                        Autonomous Multilingual Intake
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-[9px] font-mono">
                      <span className="px-2 py-0.5 bg-[#174C43] text-[#F5F3ED] rounded">EN</span>
                      <span className="px-2 py-0.5 border border-[#172C28]/20 rounded">हिन्दी</span>
                      <span className="px-2 py-0.5 border border-[#172C28]/20 rounded">Hinglish</span>
                    </div>
                  </div>
                  <div className="space-y-2 my-auto py-2 text-[10px]">
                    <div className="bg-[#F5F3ED] p-2.5 border border-[#172C28]/10">
                      <span className="font-mono text-[8px] text-[#4A5D59]">PATIENT</span>
                      <p className="mt-0.5">
                        I need an appointment with Dr. Arvind Mehta in Cardiology tomorrow morning.
                      </p>
                    </div>
                    <div className="bg-[#EDF3EE] p-2.5 border border-[#174C43]/25">
                      <span className="font-mono text-[8px] text-[#174C43]">
                        AURA · ROUTINE · Tool: list_available_slots
                      </span>
                      <p className="mt-0.5">
                        Dr. Arvind Mehta has openings at 10:00 AM and 11:30 AM in Cardiology (Wing B). Would you like me to prepare confirmation for 10:00 AM?
                      </p>
                    </div>
                  </div>
                  <div className="border-t border-[#172C28]/10 pt-2 flex items-center justify-between">
                    <span className="font-mono text-[9px] text-[#174C43]">
                      01 · Voice Capture Ready · Safety Layer Active
                    </span>
                    <span className="px-2.5 py-1 bg-[#174C43] text-white text-[9px] rounded font-medium">
                      Send Turn
                    </span>
                  </div>
                </div>
                <div className="col-span-4 bg-white border border-[#172C28]/12 p-3 flex flex-col justify-between">
                  <div>
                    <p className="font-mono text-[8px] uppercase text-[#4A5D59] mb-2">
                      Journey Timeline
                    </p>
                    <div className="space-y-1.5 text-[9px]">
                      {['Verified Identity', 'Cardiology Search', 'Confirmation Pending', 'Pre-Visit Prep', 'Check-In Token'].map(
                        (item, idx) => (
                          <div
                            key={item}
                            className={`px-2 py-1 border ${
                              idx < 2
                                ? 'border-[#174C43]/30 bg-[#EDF3EE] font-medium'
                                : 'border-[#172C28]/10 text-[#4A5D59]'
                            }`}
                          >
                            0{idx + 1}. {item}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                  <div className="border-t border-[#172C28]/10 pt-2 font-mono text-[8px] text-[#4A5D59]">
                    stateVersion: v4
                  </div>
                </div>
              </div>
            </DesktopBrowserMockup>
          </div>

          {/* Overlapping Mobile Portal Mockup */}
          <div className="absolute right-0 bottom-0 w-[26%] h-[340px]">
            <MobileDeviceMockup urlPath="/patient/appointments" label="PORTAL">
              <div className="p-2.5 space-y-2 bg-[#F5F3ED] h-full text-[9px]">
                <div className="border-b border-[#123D30]/12 pb-1.5">
                  <p className="font-mono text-[7px] text-[#4A5D59] uppercase">Confirmed Visit</p>
                  <p className="font-display text-sm text-[#172C28]">Cardiology · Wing B</p>
                </div>
                <div className="bg-white border border-[#123D30]/12 p-2 space-y-1">
                  <div className="font-semibold">Dr. Arvind Mehta</div>
                  <div className="font-mono text-[8px] text-[#174C43]">Tomorrow · 10:00 AM</div>
                  <div className="text-[8px] text-[#4A5D59]">Gate 2 Parking · Token Ready</div>
                </div>
                <div className="bg-[#174C43] text-[#F5F3ED] p-2 text-center font-medium rounded">
                  Pre-Visit Prep Checklist
                </div>
                <div className="bg-white border border-[#123D30]/12 p-2 text-[8px] text-[#4A5D59]">
                  Fast 8 hours prior for lipid panel if ordered.
                </div>
              </div>
            </MobileDeviceMockup>
          </div>
        </div>
      </div>
    </SlideCanvas>
  );
}

export function Slide10DemoPostArrival({ slide, isEditing, onUpdateSlide }: SlideRenderProps) {
  const columns = [
    {
      num: '01',
      title: 'Pre-Visit Preparation',
      patient: '“What should I prepare before tomorrow’s scan?”',
      tool: 'get_preparation_instructions → kb_fasting_prep@v2',
      outcome: 'Cited fasting instructions delivered; medical contrast queries route to staff.',
      icon: Layers,
    },
    {
      num: '02',
      title: 'Arrival Check-In & Queue',
      patient: '“I have reached the hospital lobby for my 10 AM visit.”',
      tool: 'check_in_patient → queue_entries & checkins',
      outcome: 'Queue Token C-104 issued · Cardiology Block B, Floor 2 · Wait estimate synced.',
      icon: ShieldCheck,
    },
    {
      num: '03',
      title: 'Billing, Reports & Follow-Up',
      patient: '“Is my cashless TPA cleared and can I book next month’s follow-up?”',
      tool: 'get_billing_status · get_report_status · create_followup',
      outcome: 'Invoice status & desk pickup readiness shared; follow-up saved in FOLLOWUP_SCHEDULED.',
      icon: CalendarCheck,
    },
  ];

  return (
    <SlideCanvas slideNumber={slide.number} sectionLabel={slide.sectionLabel} theme="forest">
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

        <div className="grid grid-cols-12 gap-5 my-auto py-3">
          {columns.map((col) => {
            const Icon = col.icon;
            return (
              <div
                key={col.num}
                className="col-span-4 border border-[#C5AB7C]/25 bg-[#0B1814]/65 p-5 flex flex-col justify-between min-h-[285px]"
              >
                <div>
                  <div className="flex items-center justify-between text-[#C5AB7C] font-mono text-[10px] mb-3">
                    <span>STAGE {col.num}</span>
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="font-display text-2xl text-[#F3F0E7] mb-3">{col.title}</h3>
                  <div className="space-y-3 text-xs">
                    <div className="border-t border-[#C5AB7C]/15 pt-2.5">
                      <span className="font-mono text-[9px] uppercase text-[#B8C9B5]/75">
                        01 · Patient Turn
                      </span>
                      <p className="text-[#F3F0E7] mt-0.5 italic">{col.patient}</p>
                    </div>
                    <div className="border-t border-[#C5AB7C]/15 pt-2.5">
                      <span className="font-mono text-[9px] uppercase text-[#C5AB7C]">
                        02 · Orchestration Call
                      </span>
                      <p className="font-mono text-[10px] text-[#B8C9B5] mt-0.5">{col.tool}</p>
                    </div>
                  </div>
                </div>
                <div className="border-t border-[#C5AB7C]/25 pt-2.5 mt-3">
                  <span className="font-mono text-[9px] uppercase text-[#C5AB7C]">
                    03 · Verified Outcome
                  </span>
                  <p className="text-[11px] text-[#F3F0E7]/90 mt-0.5">{col.outcome}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SlideCanvas>
  );
}
