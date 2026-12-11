export type SlideTheme = 'dark' | 'ivory' | 'forest';

export interface SlideDefinition {
  id: string;
  number: string;
  sectionLabel: string;
  theme: SlideTheme;
  headline: string;
  headlineItalicPart?: string;
  subheadline: string;
  timingHint: string;
  speakerNotes: string;
  metadata?: Record<string, string>;
}

export const INITIAL_PRESENTATION_SLIDES: SlideDefinition[] = [
  {
    id: 'slide-01-cover',
    number: '01',
    sectionLabel: 'CODERED ’26 · CASSETTE LABS CHALLENGE',
    theme: 'dark',
    headline: 'AURA Care AI',
    headlineItalicPart: 'The Autonomous Hospital Receptionist',
    subheadline: 'Care begins with a conversation.',
    timingHint: '0:45',
    speakerNotes:
      'Open calmly. AURA Care AI is our voice-first autonomous hospital receptionist built for CodeRed 26. Unlike stateless FAQ bots, AURA orchestrates the entire administrative patient journey—multilingual voice intake, verified scheduling, pre-visit prep, check-in, billing inquiry, post-visit follow-up, and fail-closed emergency escalation backed by Firebase Firestore and server-side Gemini.',
    metadata: {
      subtitleTag: 'AUTONOMOUS HOSPITAL OPERATIONS',
      challenge: 'CODERED ’26 · CASSETTE LABS CHALLENGE',
    },
  },
  {
    id: 'slide-02-problem',
    number: '02',
    sectionLabel: '01 · THE OPERATIONAL GAP',
    theme: 'dark',
    headline: "Healthcare is connected. The patient journey isn't.",
    headlineItalicPart: "isn't.",
    subheadline:
      'Electronic records exist inside departments, yet patients still experience disconnected phone trees, repeated intake questions, unverified instructions, and delayed emergency routing.',
    timingHint: '1:00',
    speakerNotes:
      'Highlight the core clinical operations gap: hospital systems track appointments and billing in silos, while patients navigate rigid IVR menus, repeat their name and phone number across every counter, receive unverified verbal prep advice, and wait in queue when emergencies occur.',
  },
  {
    id: 'slide-03-solution',
    number: '03',
    sectionLabel: '02 · UNIFIED ORCHESTRATION',
    theme: 'ivory',
    headline: 'One persistent conversation across every hospital touchpoint.',
    headlineItalicPart: 'persistent conversation',
    subheadline:
      'AURA sits at the center of hospital intake—connecting patients, front-desk reception, slot inventory, persistent patient journeys, approved hospital knowledge, and human coordinators.',
    timingHint: '1:00',
    speakerNotes:
      'Reveal AURA as the single orchestration layer linking patients, front-desk staff, real doctor slot inventory, Firestore records, grounded policies, and human escalation. Anchor the four engineering pillars: Understand, Remember, Act, Escalate.',
  },
  {
    id: 'slide-04-journey-architecture',
    number: '04',
    sectionLabel: '03 · STATE MACHINE CONTINUITY',
    theme: 'forest',
    headline: 'Thirteen explicit states. Zero lost context.',
    headlineItalicPart: 'Zero lost context.',
    subheadline:
      'Every patient interaction advances an optimistic-locked Firestore state machine tracking verified administrative identity, committed transactions, pending confirmations, and pre-handoff recovery.',
    timingHint: '1:00',
    speakerNotes:
      'Walk left to right across the lifecycle in server/hospital/journeyEngine.ts: from NEW_CALL and VERIFICATION_PENDING through VERIFIED, SCHEDULING, CONFIRMATION_PENDING, APPOINTMENT_BOOKED, PREPARATION, CHECKED_IN, QUEUE_ACTIVE, BILLING_INQUIRY, FOLLOWUP_SCHEDULED, and COMPLETED—with universal safety interrupts preserving preHandoffState.',
  },
  {
    id: 'slide-05-voice-multilingual',
    number: '05',
    sectionLabel: '04 · VOICE & LANGUAGE INTELLIGENCE',
    theme: 'ivory',
    headline: 'Built for natural English, Hindi, and Hinglish code-switching.',
    headlineItalicPart: 'Hinglish code-switching.',
    subheadline:
      'Real-time Web Audio RMS envelope capture pairs with an abstracted Sarvam Saarika STT / Bulbul TTS provider adapter that surfaces actual connection status transparently.',
    timingHint: '1:00',
    speakerNotes:
      'Point out how Indian hospital callers naturally blend languages mid-sentence. Show how our VoiceProvider interface supports Sarvam STT/TTS when SARVAM_API_KEY is configured and cleanly reports Not Connected with browser text/mic fallback when keys are absent.',
  },
  {
    id: 'slide-06-verification-memory',
    number: '06',
    sectionLabel: '05 · IDENTITY & NON-REPETITION',
    theme: 'dark',
    headline: 'Verify once. Never ask twice.',
    headlineItalicPart: 'Never ask twice.',
    subheadline:
      'Synthetic phone and date-of-birth matching binds a time-bounded verification session and redacted profile summary into patient_journeys—preventing duplicate registrations and repetitive prompts.',
    timingHint: '0:50',
    speakerNotes:
      'Explain verifyPatientTool and registerPatientTool. Once verified (dobVerified=true, redacted phone, active MRN), summarizeKnownAndMissingInfo injects verified context directly into Gemini orchestration so AURA resumes without interrogating the patient again.',
  },
  {
    id: 'slide-07-demo-booking',
    number: '07',
    sectionLabel: '06 · LIVE WORKFLOW 01 — REGISTRATION & BOOKING',
    theme: 'ivory',
    headline: 'From spoken intent to locked slot with explicit consent.',
    headlineItalicPart: 'explicit consent.',
    subheadline:
      'Demonstrating a live Hinglish Cardiology booking across voice intake, server-side two-phase confirmation, and atomic slot commitment in Firestore.',
    timingHint: '1:15',
    speakerNotes:
      'Walk the three synchronized columns: Column 01 Patient utterance; Column 02 Gemini proposes list_available_slots and prepare_booking_confirmation (never auto-committing unconfirmed writes); Column 03 Atomic Firestore write locks appointment_slots and sets APPOINTMENT_BOOKED.',
  },
  {
    id: 'slide-08-demo-reschedule',
    number: '08',
    sectionLabel: '07 · LIVE WORKFLOW 02 — RESCHEDULING & MEMORY',
    theme: 'dark',
    headline: 'Cross-session memory and atomic slot swaps.',
    headlineItalicPart: 'atomic slot swaps.',
    subheadline:
      'When a verified patient opens a new session hours later, AURA resumes pre-existing booking records and executes atomic old-slot release with new-slot reservation.',
    timingHint: '1:05',
    speakerNotes:
      'Show persistence across distinct conversationId sessions: resumePatientJourneyTool loads previousCommittedTransaction and checks confirmation currency via stateVersion and patientContextVersion before rescheduleAppointmentTool releases slot_cardio_101 and claims slot_cardio_103.',
  },
  {
    id: 'slide-09-product-showcase',
    number: '09',
    sectionLabel: '08 · PROTOTYPE SHOWCASE',
    theme: 'ivory',
    headline: 'Real patient voice and portal interfaces.',
    headlineItalicPart: 'voice and portal',
    subheadline:
      'Live AURA Care AI web application views rendered across desktop voice operations and mobile patient self-service—no concept mocks or invented screens.',
    timingHint: '1:00',
    speakerNotes:
      'Highlight the live interactive preview right inside the slide: desktop voice receptionist with live audio waveform, language switcher, verified journey rail, and responsive mobile appointment/check-in portal. Judges can launch the live route directly.',
  },
  {
    id: 'slide-10-demo-postarrival',
    number: '10',
    sectionLabel: '09 · LIVE WORKFLOW 03 — PREP, CHECK-IN & FOLLOW-UP',
    theme: 'forest',
    headline: 'Continuous coordination from fasting prep to post-visit follow-up.',
    headlineItalicPart: 'post-visit follow-up.',
    subheadline:
      'One journey tracks hospital-approved preparation checklists, wing routing with live queue tokens, transparent billing status, and post-visit follow-up windows.',
    timingHint: '1:00',
    speakerNotes:
      'Walk through Stages 04-07 in the actual backend: getPreparationInstructionsTool retrieves approved fasting guidelines with citations; checkInPatientTool writes checkins and queue_entries tokens; getBillingStatusTool reports TPA status; createFollowupTool schedules continuity.',
  },
  {
    id: 'slide-11-architecture',
    number: '11',
    sectionLabel: '10 · SYSTEM ENGINEERING BLUEPRINT',
    theme: 'dark',
    headline: 'Strict separation of AI reasoning, safety enforcement, and persistence.',
    headlineItalicPart: 'safety enforcement,',
    subheadline:
      'Gemini never holds database credentials directly. Every turn traverses server-side safety screening, Zod-validated hospital tools, and Firebase Firestore rules.',
    timingHint: '1:15',
    speakerNotes:
      'Explain the 10-stage main operational path versus the isolated emergency-red escalation pathway. Distinguish AI-powered intent/response synthesis from deterministic server validation, Firestore persistence, and human-controlled handoff decisions.',
  },
  {
    id: 'slide-12-dev-console',
    number: '12',
    sectionLabel: '11 · OBSERVABILITY & DEVELOPER TRACE',
    theme: 'dark',
    headline: 'Inspect every intent, safety gate, and tool call in real time.',
    headlineItalicPart: 'every intent,',
    subheadline:
      'Structured server telemetry exposes the exact 13-step orchestration trace—redacting phone numbers, dates of birth, and credentials before persistence.',
    timingHint: '1:00',
    speakerNotes:
      'Show the real developer console built into StaffEvalPage paired with structured server JSON logs from server/ai/geminiOrchestrator.ts: requestId, intent, safetyTier, screeningMode, retrievedDocIds, authorizedTools, blockedTools, and millisecond latency.',
  },
  {
    id: 'slide-13-database',
    number: '13',
    sectionLabel: '12 · FIRESTORE SCHEMA & INTEGRITY',
    theme: 'ivory',
    headline: 'Relational discipline on document persistence.',
    headlineItalicPart: 'document persistence.',
    subheadline:
      'Seven hardened Firestore collections enforce owner-scoped privacy, duplicate-booking protection, idempotency keys, and immutable audit history.',
    timingHint: '1:05',
    speakerNotes:
      'Walk through the 7 real Firestore collections deployed in ai-studio-remixauracareai-ed76edab: patients, patient_journeys, appointments, appointment_slots, hospital_knowledge, human_handoffs, and audit_logs—protected by ESLint-verified security rules and optimistic _updateTime concurrency.',
  },
  {
    id: 'slide-14-safety-handoff',
    number: '14',
    sectionLabel: '13 · INDEPENDENT CLINICAL SAFETY ENGINE',
    theme: 'dark',
    headline: 'Autonomous where appropriate. Human-controlled where necessary.',
    headlineItalicPart: 'Human-controlled',
    subheadline:
      'Fail-closed deterministic + semantic screening across English, Hindi, and Hinglish halts routine workflows immediately upon clinical risk, distress, anger, confusion, or prompt injection.',
    timingHint: '1:20',
    speakerNotes:
      'Emphasize the four operational routing categories (ROUTINE, CLINICAL_OR_UNCERTAIN, URGENT_OR_DISTRESSED, SECURITY_VIOLATION). When urgent distress strikes mid-booking, pending confirmations expire immediately, 112/108 + Gate 1 guidance appears without OTP delay, and STAFF_CONNECTED activates ONLY when staff joins.',
  },
  {
    id: 'slide-15-supervisor-dashboard',
    number: '15',
    sectionLabel: '14 · SUPERVISOR OPERATIONS PLATFORM',
    theme: 'ivory',
    headline: 'Real-time human takeover without conflicting AI replies.',
    headlineItalicPart: 'without conflicting AI replies.',
    subheadline:
      'Authorized hospital coordinators monitor live Firestore escalation listeners, view redacted summaries, pause autonomous AI replies, respond directly, and cleanly return control.',
    timingHint: '1:10',
    speakerNotes:
      'Point to the numbered callouts across the actual Staff Escalations & Overview screens: live inbox listeners, urgent alert banners, real responseTimeMs computation, AI-paused indicator during STAFF_CONNECTED, distinct staff_human message attribution, and safe return to preHandoffState.',
  },
  {
    id: 'slide-16-knowledge-grounding',
    number: '16',
    sectionLabel: '15 · GROUNDED HOSPITAL KNOWLEDGE',
    theme: 'forest',
    headline: 'Approved institutional truth. Zero unverified medical improvisation.',
    headlineItalicPart: 'Zero unverified',
    subheadline:
      'Knowledge retrieval filters strictly for approved staff-curated documents, neutralizes embedded injections, cites document versions, and transfers unverified clinical prep requests.',
    timingHint: '0:55',
    speakerNotes:
      'Explain retrieveApprovedHospitalKnowledge() in server/knowledge/hospitalKnowledge.ts: drafts are excluded, prompt injections inside retrieved articles are stripped, insufficientEvidence triggers honest refusal, and medicalPrepTransferRequired routes procedures like contrast MRI to staff.',
  },
  {
    id: 'slide-17-evaluation',
    number: '17',
    sectionLabel: '16 · VERIFICATION & EVALUATION REPORT',
    theme: 'ivory',
    headline: 'Measured engineering verification—with full transparency.',
    headlineItalicPart: 'full transparency.',
    subheadline:
      'Every claim distinguishes deterministic test verification from live API dependencies and proposed 50-scenario hackathon targets. Zero fabricated benchmarks.',
    timingHint: '1:10',
    speakerNotes:
      'Present exact measured results truthfully: 20 deterministic unit & safety harness cases executed via npm run test:all (8/8 journey state machine, 5/5 orchestration, 7/7 safety & escalation; 19/20 pass offline while Case 01 executes live Gemini when configured), plus clear separation of untested telephony load and the 50-scenario target.',
  },
  {
    id: 'slide-18-differentiation',
    number: '18',
    sectionLabel: '17 · ARCHITECTURAL COMPARISON',
    theme: 'dark',
    headline: 'Beyond phone trees and stateless chatbots.',
    headlineItalicPart: 'stateless chatbots.',
    subheadline:
      'A direct architectural comparison between conventional hospital IVRs, generic LLM wrappers, and AURA Care AI across real system invariants.',
    timingHint: '0:50',
    speakerNotes:
      'Contrast conventional IVRs and basic chatbots against AURA across seven verifiable engineering properties: real transactional tools, persistent Firestore state, bilingual voice, bound confirmation currency, independent fail-closed safety, browser human takeover, and redacted audits.',
  },
  {
    id: 'slide-19-roadmap',
    number: '19',
    sectionLabel: '18 · DEPLOYMENT HORIZON',
    theme: 'ivory',
    headline: 'Built as a disciplined prototype, architected for hospital scale.',
    headlineItalicPart: 'hospital scale.',
    subheadline:
      'Transition path from CodeRed ’26 validated prototype to 50-scenario clinical benchmark completion and standards-based hospital integration.',
    timingHint: '0:45',
    speakerNotes:
      'Outline our practical post-hackathon path without overclaiming: expand the automated safety & workflow suite from 20 to 50+ scenarios, connect live SIP/WebRTC audio into the existing VoiceProvider interface, and bridge synthetic tools to HL7 FHIR / ABDM gateways.',
  },
  {
    id: 'slide-20-closing',
    number: '20',
    sectionLabel: 'THANK YOU · LIVE PROTOTYPE',
    theme: 'dark',
    headline: 'One conversation. Every step of care.',
    headlineItalicPart: 'Every step of care.',
    subheadline:
      'Explore the live AURA Care AI Patient Voice Portal, Staff Takeover Console, and automated evaluation suite.',
    timingHint: '0:30',
    speakerNotes:
      'Conclude calmly. Invite judges to scan or open the live application URL, test English/Hindi voice intake or emergency interruption on /patient/voice, and inspect real-time handoff and trace logs on /staff/escalations.',
    metadata: {
      teamName: 'Team AURA · CodeRed ’26',
      teamMembers: 'CodeRed ’26 Cassette Labs Challenge Submission',
      contactEmail: 'officialvx11@gmail.com',
    },
  },
];
