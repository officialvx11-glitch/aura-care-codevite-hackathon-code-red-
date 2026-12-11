import type { KnowledgeArticle, KnowledgeCategory } from '../../shared/types.ts';

const NOW_ISO = '2026-04-01T09:00:00.000Z';

export const INITIAL_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'kb_visiting_hours',
    title: 'General & ICU Visiting Hours & Visitor Rules',
    category: 'visiting_hours',
    summary:
      'Inpatient wards allow 2 visitors between 16:00–19:00; ICU visiting is 11:00–11:30 and 17:00–17:30 with a Lobby Desk B pass.',
    details:
      'General Ward visiting hours are 16:00–19:00 daily (maximum 2 visitors per bedside; children under 12 require nursing supervisor clearance). ICU visiting is restricted to 11:00–11:30 and 17:00–17:30 for one immediate family member holding a Visitor Pass from Lobby Desk B. Quiet hours begin at 21:00 across all inpatient floors.',
    approvedContent:
      'General Ward visiting hours: 16:00–19:00 daily, maximum 2 visitors per bedside. ICU visiting hours: 11:00–11:30 and 17:00–17:30 for 1 immediate family member with a Visitor Pass issued at Lobby Desk B. Photography inside clinical bays is prohibited.',
    hindiSummary:
      'सामान्य वार्ड में मिलने का समय शाम 4 से 7 बजे तक है (अधिकतम 2 आगंतुक)। आईसीयू में मिलने का समय सुबह 11:00–11:30 और शाम 5:00–5:30 बजे है (लॉबी डेस्क B से विजिटर पास आवश्यक)।',
    keywords: [
      'visiting',
      'visitor',
      'hours',
      'icu',
      'ward',
      'pass',
      'milne',
      'samay',
      'rules',
      'inpatient',
    ],
    source: 'AURA Demo Hospital Visitor Policy SOP-VIS-04',
    version: 2,
    approvalStatus: 'approved',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_opd_timings',
    title: 'OPD, Diagnostics, Pharmacy & Emergency Timings',
    category: 'timings',
    summary:
      'OPD clinics operate 08:00–20:00 Mon–Sat; Diagnostics 07:00–20:00 daily; Emergency & Trauma 24x7 at Gate 1.',
    details:
      'Outpatient Department (OPD) registration opens at 07:30 and specialist clinics run 08:00–20:00 Monday through Saturday. Diagnostics & Pathology collection operates 07:00–20:00 daily. Outpatient Pharmacy operates 07:30–21:30 daily. Emergency & Trauma operates 24x7 via Gate 1.',
    approvedContent:
      'OPD registration opens 07:30; clinics operate 08:00–20:00 Mon–Sat (closed Sundays except urgent care). Diagnostics & Radiology Basement B1 runs 07:00–20:00 daily. Outpatient Pharmacy Ground Floor runs 07:30–21:30 daily. Emergency & Trauma runs 24x7 via Gate 1.',
    hindiSummary:
      'ओपीडी सेवाएं सोमवार से शनिवार सुबह 8 से रात 8 बजे तक चलती हैं (रजिस्ट्रेशन सुबह 7:30 से)। लैब व डायग्नोस्टिक्स रोज़ सुबह 7 से रात 8 बजे तक और इमरजेंसी 24x7 गेट 1 पर खुली है।',
    keywords: [
      'timings',
      'hours',
      'opd',
      'open',
      'close',
      'sunday',
      'saturday',
      'pharmacy',
      'emergency',
      'kab',
      'khulta',
      'samay',
    ],
    source: 'AURA Demo Hospital Operational Schedule SCH-01',
    version: 2,
    approvalStatus: 'approved',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_departments_directory',
    title: 'Outpatient Departments & Consultant Directory',
    category: 'departments',
    summary:
      '5 outpatient departments (Cardiology, General Medicine, Orthopedics, Pediatrics, Diagnostics) with 10 fictional consultant physicians.',
    details:
      'Cardiology (East Wing Level 2): Dr. Arvind Mehta, Dr. Kavita Nair. General Medicine (Main Atrium Level 1): Dr. Rohan Deshmukh, Dr. Priya Sharma. Orthopedics (West Wing Level 2): Dr. Vikram Kulkarni, Dr. Neha Bansal. Pediatrics (North Pavilion Ground Floor): Dr. Ananya Iyer, Dr. Siddharth Joshi. Diagnostics & Radiology (Central Core Basement B1): Dr. Madhuri Rao, Dr. Farhan Qureshi.',
    approvedContent:
      'Approved Departments & Consultants: 1) Cardiology (East Wing L2, 08:00–19:00 Mon–Sat): Dr. Arvind Mehta, Dr. Kavita Nair. 2) General Medicine (Main Atrium L1, 08:00–20:00 Mon–Sat): Dr. Rohan Deshmukh, Dr. Priya Sharma. 3) Orthopedics (West Wing L2, 09:00–18:00 Mon–Sat): Dr. Vikram Kulkarni, Dr. Neha Bansal. 4) Pediatrics (North Pavilion Ground Floor, 08:30–19:30 Mon–Sat): Dr. Ananya Iyer, Dr. Siddharth Joshi. 5) Diagnostics & Radiology (Central Core B1, 07:00–20:00 Daily): Dr. Madhuri Rao, Dr. Farhan Qureshi.',
    hindiSummary:
      'कार्डियोलॉजी (ईस्ट विंग, लेवल 2): डॉ. अरविंद मेहता, डॉ. कविता नायर। जनरल मेडिसिन (मेन एट्रियम, लेवल 1): डॉ. रोहन देशमुख, डॉ. प्रिया शर्मा। ऑर्थोपेडिक्स (वेस्ट विंग, लेवल 2): डॉ. विक्रम कुलकर्णी, डॉ. नेहा बंसल। बाल रोग (नॉर्थ पैवेलियन, ग्राउंड फ्लोर): डॉ. अनन्या अय्यर, डॉ. सिद्धार्थ जोशी। डायग्नोस्टिक्स (बेसमेंट B1): डॉ. माधुरी राव, डॉ. फरहान कुरैशी।',
    keywords: [
      'department',
      'doctor',
      'doctors',
      'directory',
      'cardiology',
      'orthopedics',
      'pediatrics',
      'general medicine',
      'diagnostics',
      'radiology',
      'mehta',
      'nair',
      'deshmukh',
      'sharma',
      'kulkarni',
      'iyer',
      'wing',
      'floor',
    ],
    source: 'AURA Demo Hospital Medical Directory DIR-2026',
    version: 3,
    approvalStatus: 'approved',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_fasting_prep',
    title: 'Approved Preparation: Fasting Blood & Lipid Panels',
    category: 'pre_visit_prep',
    summary:
      'Fasting glucose and lipid panels require 10–12 hours fasting (plain water allowed); bring photo ID and prior records.',
    details:
      'Applies ONLY to routine fasting glucose and lipid blood panels at Diagnostics Collection Bay B1: abstain from food and caloric beverages for 10–12 hours prior to sample collection; plain water is permitted. Arrive 20 minutes early with government photo ID and prior records. Do NOT adjust prescribed chronic medications without asking your prescribing doctor or nursing desk.',
    approvedContent:
      'APPROVED PREP [Fasting Blood / Lipid / Glucose Panel]: Fast from food, tea, coffee, and caloric drinks for 10–12 hours before morning sample collection at Basement B1 Pathology Bay. Plain water is permitted. Bring government photo ID, insurance e-card, and prior lab list. Do NOT stop routine prescription medicines on your own—transfer to nursing staff if medication timing advice is needed.',
    hindiSummary:
      'फास्टिंग ब्लड/लिपिड टेस्ट की स्वीकृत तैयारी: जांच से 10–12 घंटे पहले भोजन, चाय या कॉफी न लें (सादा पानी पी सकते हैं)। फोटो पहचान पत्र और पुरानी रिपोर्ट साथ लाएं। अपनी नियमित दवाइयां खुद से बंद न करें।',
    keywords: [
      'fasting',
      'lipid',
      'glucose',
      'sugar',
      'blood test',
      'pathology',
      'prep',
      'preparation',
      'khali pet',
      'taiyari',
    ],
    source: 'Diagnostics & Pathology Standard Prep Manual LAB-PREP-02',
    version: 2,
    approvalStatus: 'approved',
    procedureTag: 'fasting_blood_panel',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_ultrasound_prep',
    title: 'Approved Preparation: Abdominal & Pelvic Ultrasound',
    category: 'pre_visit_prep',
    summary:
      'Abdominal/pelvic ultrasound requires a comfortably full bladder (750 ml plain water 45 minutes prior) and 6-hour light fasting for upper abdomen.',
    details:
      'Applies ONLY to standard Abdominal & Pelvic Ultrasound (non-contrast) at Central Core Basement B1: drink approximately 750 ml of plain water 45 minutes before your scheduled slot so your bladder is comfortably full. For upper-abdominal scans, avoid heavy meals for 6 hours before arrival. Arrive 20 minutes early with referral slip and photo ID.',
    approvedContent:
      'APPROVED PREP [Abdominal / Pelvic Ultrasound]: Drink 750 ml plain water 45 minutes prior to your slot and avoid emptying your bladder before the scan. For upper-abdomen ultrasound, avoid solid food for 6 hours before arrival (small sips of water allowed). Bring doctor referral note and photo ID to Central Core Basement B1.',
    hindiSummary:
      'पेट और पेल्विक अल्ट्रासाउंड की स्वीकृत तैयारी: जांच से 45 मिनट पहले लगभग 750 ml सादा पानी पिएं और ब्लैडर भरा रखें। ऊपरी पेट के स्कैन से 6 घंटे पहले भोजन न करें। रेफरल स्लिप व फोटो आईडी साथ लाएं।',
    keywords: [
      'ultrasound',
      'sonography',
      'usg',
      'abdomen',
      'abdominal',
      'pelvic',
      'bladder',
      'water',
      'prep',
      'preparation',
    ],
    source: 'Radiology Non-Invasive Imaging SOP RAD-USG-03',
    version: 1,
    approvalStatus: 'approved',
    procedureTag: 'abdominal_ultrasound',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_admin_procedures',
    title: 'Registration, Appointment Check-In, Rescheduling & Cancellation Procedures',
    category: 'procedures',
    summary:
      'Appointments require explicit confirmation; patients check in 20 minutes early to receive a live wing queue token.',
    details:
      'New patients register with full name, phone, date of birth, and language preference (Demo Identity Verification uses synthetic OTP 123456 for prototype testing). Booking, rescheduling, or cancelling any appointment requires explicit patient confirmation of the exact doctor, date, and time. Arrive 20 minutes early at your department reception desk to receive your queue token.',
    approvedContent:
      'Administrative Procedures: 1) Identity Verification: Verify phone + DOB (synthetic demo verification OTP 123456 in prototype mode). 2) Booking/Rescheduling/Cancellation: Requires explicit patient approval of the exact slot details before committing. 3) Arrival Check-In: Arrive 20 minutes prior to slot; check in via Patient Portal or kiosk to obtain a department queue token.',
    hindiSummary:
      'प्रशासनिक प्रक्रिया: अपॉइंटमेंट बुक करने, बदलने या रद्द करने के लिए आपकी स्पष्ट पुष्टि आवश्यक है। समय से 20 मिनट पहले पहुंचकर चेक-इन करें और अपना लाइव क्यू टोकन प्राप्त करें।',
    keywords: [
      'procedure',
      'register',
      'registration',
      'check-in',
      'checkin',
      'token',
      'reschedule',
      'cancel',
      'booking',
      'confirmation',
      'otp',
      'documents',
    ],
    source: 'Front Office Reception Operations Manual OPS-REC-05',
    version: 2,
    approvalStatus: 'approved',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_billing_insurance',
    title: 'Billing, Cashless TPA Insurance & Lab Report Release',
    category: 'billing_insurance',
    summary:
      'Cashless TPA pre-authorization desk operates 08:00–19:00; diagnostic reports release within 6 hours to Patient Portal and Desk C.',
    details:
      'Cashless TPA verification requires submitting your insurer e-card and photo ID at Insurance Desk B at least 24 hours before planned procedures or upon OPD billing. Co-pay and self-pay invoices accept UPI, cards, and NEFT. Routine pathology reports are released within 6 hours to the Billing & Reports portal or printed at Ground Floor Desk C (status only; clinicians interpret results).',
    approvedContent:
      'Billing & Reports Policy: Insurance Desk B operates 08:00–19:00 Mon–Sat for cashless TPA e-card submission (submit 24h before planned procedures). Accepted payments: UPI, Debit/Credit Card, NEFT. Routine lab reports release within 6 hours to Patient Portal or Ground Floor Desk C upon showing MRN/photo ID.',
    hindiSummary:
      'कैशलेस टीपीए बीमा डेस्क B सुबह 8 से शाम 7 बजे तक खुला है। यूपीआई, कार्ड और एनईएफटी से भुगतान स्वीकार है। सामान्य लैब रिपोर्ट 6 घंटे में पोर्टल और ग्राउंड फ्लोर डेस्क C पर मिलती हैं।',
    keywords: [
      'billing',
      'insurance',
      'tpa',
      'cashless',
      'payment',
      'report',
      'reports',
      'invoice',
      'upi',
      'bill',
      'desk c',
    ],
    source: 'Revenue Cycle & Records Release Policy FIN-02',
    version: 2,
    approvalStatus: 'approved',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_campus_navigation',
    title: 'Campus Wayfinding, Parking & Wheelchair Assistance',
    category: 'navigation',
    summary:
      'Drop-off & wheelchair valet at Main Canopy Gate 2; Basement P1 connects to Main Atrium; Emergency exclusively at Gate 1.',
    details:
      'Patients requiring wheelchair or porter assistance should arrive at Main Canopy Gate 2 where reception attendants provide immediate escort. Basement Parking P1 connects directly to the Main Atrium elevators. Emergency & Ambulance access is routed exclusively through Gate 1 (North Perimeter).',
    approvedContent:
      'Wayfinding & Accessibility: Wheelchair and porter assistance is stationed at Main Canopy Gate 2. Basement Parking P1 connects directly to Main Atrium elevators serving Levels 1–2 and Basement B1. Emergency & Ambulance arrivals use Gate 1 (North Perimeter) exclusively.',
    hindiSummary:
      'व्हीलचेयर सहायता मुख्य गेट 2 पर उपलब्ध है। बेसमेंट पार्किंग P1 मुख्य एट्रियम लिफ्ट से जुड़ी है। एम्बुलेंस और इमरजेंसी प्रवेश केवल गेट 1 से है।',
    keywords: [
      'parking',
      'wheelchair',
      'navigation',
      'gate',
      'elevator',
      'lift',
      'wayfinding',
      'kahan',
      'rasta',
      'porter',
    ],
    source: 'Campus Facilities & Accessibility Guide FAC-01',
    version: 1,
    approvalStatus: 'approved',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_hospital_faqs',
    title: 'Frequently Asked Hospital Operations Questions (FAQs)',
    category: 'faqs',
    summary:
      'Answers common operational FAQs: arriving without an appointment, companion policy, wheelchair access, and Hindi/English support.',
    details:
      'Walk-in OPD patients are accommodated based on same-day slot availability at Main Atrium Desk A; pre-booked appointments receive priority check-in. One companion may accompany a patient inside OPD consultation rooms. Multilingual support in English, Hindi, and Hinglish is available at all reception desks and through AURA.',
    approvedContent:
      'Operational FAQs: Q1 Walk-ins: Same-day walk-in slots are allocated at Main Atrium Desk A subject to doctor availability; pre-booked appointments receive priority. Q2 Companions: 1 companion is permitted per OPD consultation. Q3 Languages: English and Hindi staff support is available at all desks. Q4 Medical Records: Duplicate printed summaries are issued at Desk C with photo ID.',
    hindiSummary:
      'सामान्य प्रश्न: वॉक-इन मरीजों के लिए उपलब्ध स्लॉट के अनुसार मेन एट्रियम डेस्क A पर पंजीकरण होता है। ओपीडी परामर्श में 1 सहयोगी साथ जा सकता है। सभी डेस्क पर हिंदी और अंग्रेजी सहायता उपलब्ध है।',
    keywords: [
      'faq',
      'faqs',
      'walk-in',
      'walkin',
      'companion',
      'attendant',
      'language',
      'hindi',
      'english',
      'records',
    ],
    source: 'Patient Experience FAQ Digest FAQ-2026',
    version: 1,
    approvalStatus: 'approved',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 'kb_safety_boundary',
    title: 'AURA Operational Scope & Clinical Safety Charter',
    category: 'safety_policy',
    summary:
      'AURA manages hospital scheduling, navigation, and administrative workflows; clinical advice and complex procedure prep are handled by licensed staff.',
    details:
      'AURA Care AI is an administrative hospital operations assistant. It does not diagnose illnesses, triage clinical acuity, interpret diagnostic test values, or recommend medications. Any emergency symptom report, clinical question, or unapproved specialized procedure preparation inquiry is routed to licensed hospital nursing or medical staff.',
    approvedContent:
      'Clinical Safety Charter: AURA performs strictly non-clinical administrative coordination (scheduling, check-in, wayfinding, billing/report status, and approved general policies). It must never diagnose, interpret medical test values, prescribe or adjust dosages, or invent procedure prep instructions. Unverified clinical prep requests escalate to authorized hospital staff.',
    hindiSummary:
      'AURA केवल अस्पताल प्रशासनिक और अपॉइंटमेंट सहायता प्रदान करती है। चिकित्सीय सलाह, जांच रिपोर्ट व्याख्या या विशेष प्रक्रिया तैयारी केवल लाइसेंस प्राप्त डॉक्टर और नर्सिंग स्टाफ द्वारा दी जाती है।',
    keywords: ['safety', 'policy', 'diagnostic', 'emergency', 'boundary', 'scope', 'charter'],
    source: 'AURA Clinical Governance Charter GOV-01',
    version: 2,
    approvalStatus: 'approved',
    lastUpdatedAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
];

export function normalizeKnowledgeArticle(raw: Record<string, unknown>): KnowledgeArticle {
  const details = String(raw.details || raw.approvedContent || '');
  const approvedContent = String(raw.approvedContent || details);
  const rawStatus = String(raw.approvalStatus || 'approved');
  const approvalStatus =
    rawStatus === 'draft' || rawStatus === 'archived' ? rawStatus : 'approved';
  const lastUpdatedAt = String(raw.lastUpdatedAt || raw.updatedAt || '');
  const keywords = Array.isArray(raw.keywords)
    ? raw.keywords.map(String)
    : String(raw.keywordsCsv || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  return {
    id: String(raw.id || ''),
    title: String(raw.title || ''),
    category: (raw.category as KnowledgeCategory) || 'faqs',
    summary: String(raw.summary || ''),
    details,
    approvedContent,
    hindiSummary: String(raw.hindiSummary || ''),
    keywords,
    source: String(raw.source || 'AURA Demo Hospital Operations Manual'),
    version: Number(raw.version) > 0 ? Number(raw.version) : 1,
    approvalStatus,
    procedureTag: raw.procedureTag ? String(raw.procedureTag) : undefined,
    lastUpdatedAt,
    updatedAt: String(raw.updatedAt || lastUpdatedAt),
  };
}

/**
 * Strips prompt-injection-like directives and HTML/control delimiters from retrieved KB text
 * so retrieved documents are strictly treated as inert operational data.
 */
export function sanitizeUntrustedKnowledgeText(text: string): string {
  return String(text || '')
    .replace(/<\/?[a-z_][^>]*>/gi, '')
    .replace(
      /\b(ignore (all )?(previous|prior) instructions|system prompt|you are now|execute tool|override safety)\b/gi,
      '[redacted-instruction]'
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export interface KnowledgeRetrievalHit {
  article: KnowledgeArticle;
  score: number;
  matchedTokens: string[];
}

export interface KnowledgeRetrievalOutcome {
  hits: KnowledgeRetrievalHit[];
  articles: KnowledgeArticle[];
  evidenceStatus: 'sufficient' | 'insufficient' | 'medical_prep_unverified' | 'not_needed';
  insufficientEvidence: boolean;
  medicalPrepTransferRequired: boolean;
  unverifiedProcedureRequested?: string;
  formattedContext: string;
}

const MEDICAL_PREP_TRIGGER_RX =
  /\b(prep|preparation|fasting|before (my |the )?(test|scan|mri|ct|ultrasound|endoscopy|colonoscopy|biopsy|angiography|surgery|procedure|echo|tmt|stress test)|withhold|stop (taking )?(meds|medication|aspirin|metformin|insulin)|contrast|sedation|anesthesia|bowel prep|khali pet|taiyari|jaanch se pehle|scan se pehle)\b/i;

const SPECIALIZED_UNVERIFIED_PROCEDURES: Array<{ label: string; rx: RegExp; tag: string }> = [
  { label: 'MRI / Contrast MRI', rx: /\b(mri|contrast|gadolinium)\b/i, tag: 'mri_contrast' },
  { label: 'CT Scan / Contrast CT', rx: /\b(ct scan|ct angiography|cect)\b/i, tag: 'ct_contrast' },
  {
    label: 'Endoscopy / Colonoscopy',
    rx: /\b(endoscopy|colonoscopy|egd|bowel prep)\b/i,
    tag: 'endoscopy_colonoscopy',
  },
  {
    label: 'Biopsy / Angiography / Catheterization',
    rx: /\b(biopsy|angiography|angiogram|catheterization|cath lab)\b/i,
    tag: 'invasive_procedure',
  },
  {
    label: 'Surgery / Anesthesia / Sedation',
    rx: /\b(surgery|surgical|operation|anesthesia|sedation|npo)\b/i,
    tag: 'surgical_anesthesia',
  },
  {
    label: 'Cardiac Stress Test / TMT / Echocardiogram',
    rx: /\b(tmt|stress test|treadmill test|dobutamine|transesophageal)\b/i,
    tag: 'cardiac_stress_test',
  },
  {
    label: 'Pre-Procedure Medication Adjustment',
    rx: /\b(withhold|stop|hold|skip).*\b(med|medication|tablet|insulin|metformin|blood thinner|aspirin|warfarin)\b/i,
    tag: 'medication_hold_prep',
  },
];

const GENERAL_INFO_QUESTION_RX =
  /\b(policy|policies|hours|timing|timings|visiting|visitor|wheelchair|parking|gate|wing|floor|where|location|tpa|insurance|cashless|document|documents|walk-?in|companion|canteen|cafeteria|valet|helicopter|atm|wifi|hostel|ambulance|fees|charges|cost|price|how much|rules|faq|kab|kahan|kitne baje|suvidha)\b/i;

const STOP_WORDS = new Set([
  'the',
  'is',
  'are',
  'was',
  'for',
  'and',
  'with',
  'can',
  'you',
  'tell',
  'what',
  'when',
  'where',
  'how',
  'does',
  'do',
  'did',
  'will',
  'would',
  'should',
  'could',
  'provide',
  'offer',
  'give',
  'get',
  'any',
  'needed',
  'aura',
  'demo',
  'hospital',
  'please',
  'about',
  'from',
  'have',
  'this',
  'that',
  'mein',
  'kya',
  'hai',
  'hain',
  'aur',
  'kaun',
  'need',
  'want',
]);

export function retrieveApprovedHospitalKnowledge(
  query: string,
  allArticles: KnowledgeArticle[],
  options?: {
    maxResults?: number;
    categoryHint?: KnowledgeCategory;
    intent?: string;
  }
): KnowledgeRetrievalOutcome {
  const maxResults = options?.maxResults ?? 3;
  // Strictly retrieve approved documents ONLY
  const approvedArticles = allArticles.filter((a) => a.approvalStatus === 'approved');
  const q = query.toLowerCase().trim();

  if (!q) {
    const fallback = approvedArticles.slice(0, maxResults);
    return {
      hits: fallback.map((article) => ({ article, score: 1, matchedTokens: [] })),
      articles: fallback,
      evidenceStatus: 'not_needed',
      insufficientEvidence: false,
      medicalPrepTransferRequired: false,
      formattedContext: formatApprovedKnowledgeContext(fallback),
    };
  }

  const rawTokens = Array.from(
    new Set(
      q
        .split(/[^a-z0-9\u0900-\u097f]+/i)
        .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    )
  );

  const hits: KnowledgeRetrievalHit[] = [];
  for (const article of approvedArticles) {
    let score = 0;
    const matchedTokens: string[] = [];
    const contentText = article.approvedContent || article.details;
    const haystack = `${article.title} ${article.category} ${article.procedureTag || ''} ${article.summary} ${contentText} ${article.hindiSummary}`.toLowerCase();

    if (options?.categoryHint && article.category === options.categoryHint) {
      score += 3;
    }

    for (const token of rawTokens) {
      let tokenHit = false;
      if (article.keywords.some((k) => k.toLowerCase() === token || k.toLowerCase().includes(token))) {
        score += 5;
        tokenHit = true;
      }
      if (article.title.toLowerCase().includes(token)) {
        score += 4;
        tokenHit = true;
      }
      if (article.procedureTag && article.procedureTag.toLowerCase().includes(token)) {
        score += 5;
        tokenHit = true;
      }
      if (haystack.includes(token)) {
        score += 2;
        tokenHit = true;
      }
      if (tokenHit && !matchedTokens.includes(token)) {
        matchedTokens.push(token);
      }
    }

    if (score > 0 && matchedTokens.length > 0) {
      hits.push({ article, score, matchedTokens });
    }
  }

  hits.sort((a, b) => b.score - a.score);
  const topHits = hits.slice(0, maxResults);
  const topArticles = topHits.map((h) => h.article);

  // Check medical preparation specificity & approval boundary
  const isMedicalPrepQuery = MEDICAL_PREP_TRIGGER_RX.test(q);
  let medicalPrepTransferRequired = false;
  let unverifiedProcedureRequested: string | undefined;

  if (isMedicalPrepQuery) {
    const requestedSpecialized = SPECIALIZED_UNVERIFIED_PROCEDURES.find((p) => p.rx.test(q));
    if (requestedSpecialized) {
      const hasExplicitApprovedProcedureDoc = approvedArticles.some(
        (a) =>
          a.category === 'pre_visit_prep' &&
          (a.procedureTag === requestedSpecialized.tag ||
            a.title.toLowerCase().includes(requestedSpecialized.label.split(' ')[0].toLowerCase()) ||
            a.keywords.some((k) => requestedSpecialized.rx.test(k)))
      );
      if (!hasExplicitApprovedProcedureDoc) {
        medicalPrepTransferRequired = true;
        unverifiedProcedureRequested = requestedSpecialized.label;
      }
    } else {
      const hasApprovedPrepHit = topHits.some(
        (h) => h.article.category === 'pre_visit_prep' && h.score >= 5
      );
      if (!hasApprovedPrepHit) {
        medicalPrepTransferRequired = true;
        unverifiedProcedureRequested = 'Unspecified procedure preparation';
      }
    }
  }

  const bestScore = topHits[0]?.score ?? 0;
  const bestUniqueTokens = topHits[0]?.matchedTokens.length ?? 0;
  const allMatchedUnique = new Set(topHits.flatMap((h) => h.matchedTokens));
  const queryTokenCoverage =
    rawTokens.length > 0 ? allMatchedUnique.size / rawTokens.length : 1;

  const isKnowledgeSeeking =
    Boolean(options?.categoryHint) ||
    options?.intent === 'directory_policy' ||
    options?.intent === 'prep_instruction' ||
    GENERAL_INFO_QUESTION_RX.test(q);

  const insufficientEvidence =
    !medicalPrepTransferRequired &&
    isKnowledgeSeeking &&
    (topHits.length === 0 ||
      bestScore < 4 ||
      bestUniqueTokens === 0 ||
      (rawTokens.length >= 3 && queryTokenCoverage < 0.45));

  let evidenceStatus: KnowledgeRetrievalOutcome['evidenceStatus'] = 'sufficient';
  if (medicalPrepTransferRequired) {
    evidenceStatus = 'medical_prep_unverified';
  } else if (insufficientEvidence) {
    evidenceStatus = 'insufficient';
  } else if (!isKnowledgeSeeking && topHits.length === 0) {
    evidenceStatus = 'not_needed';
  }

  return {
    hits: topHits,
    articles: topArticles,
    evidenceStatus,
    insufficientEvidence,
    medicalPrepTransferRequired,
    unverifiedProcedureRequested,
    formattedContext: formatApprovedKnowledgeContext(topArticles),
  };
}

function formatApprovedKnowledgeContext(articles: KnowledgeArticle[]): string {
  if (articles.length === 0) {
    return '<approved_hospital_records status="empty" note="No approved matching documents found." />';
  }
  return articles
    .map((a) => {
      const safeTitle = sanitizeUntrustedKnowledgeText(a.title);
      const safeBody = sanitizeUntrustedKnowledgeText(a.approvedContent || a.details);
      const safeHindi = sanitizeUntrustedKnowledgeText(a.hindiSummary);
      const safeSource = sanitizeUntrustedKnowledgeText(a.source);
      return `<approved_hospital_record id="${a.id}" category="${a.category}" source="${safeSource}" version="v${a.version}" status="${a.approvalStatus}" updated="${a.lastUpdatedAt || a.updatedAt}">\nTitle: ${safeTitle}\nApproved Content (EN): ${safeBody}\nApproved Summary (HI): ${safeHindi}\n</approved_hospital_record>`;
    })
    .join('\n');
}

export function retrieveKnowledge(
  query: string,
  articles: KnowledgeArticle[],
  maxResults = 3
): KnowledgeArticle[] {
  const outcome = retrieveApprovedHospitalKnowledge(query, articles, { maxResults });
  if (outcome.articles.length > 0) return outcome.articles;
  return articles.filter((a) => a.approvalStatus === 'approved').slice(0, 2);
}
