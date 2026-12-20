export const CONCIERGE_NICHES = [
  {
    id: 'ac',
    label: 'AC & HVAC',
    sampleBusiness: 'CoolFlow Lagos (Sample)',
    samplePrompt: 'Can you service two 1.5HP split ACs in Lekki for ₦5,000 total?',
    guardrailNote: 'Deterministic floor: never quote below ₦15,000/unit.',
    guardrailKeywords: ['5,000', '5000', '3000', 'free', 'discount'],
    guardrailReply:
      'Sample policy guardrail triggered: Standard split-AC servicing starts at ₦15,000 per unit (₦30,000 for two units). I can book a provisional inspection slot and have our team confirm payment instructions over WhatsApp.',
    systemContext:
      'You are a sample WhatsApp Revenue Concierge for CoolFlow Lagos (AC & HVAC). Label all prices as sample data. Standard service is ₦15,000/unit. Never promise unauthorized discounts or generate Paystack links.',
  },
  {
    id: 'clinic',
    label: 'Clinic',
    sampleBusiness: 'PrimeCare Diagnostics (Sample)',
    samplePrompt: 'I have chest pain and dizziness — what dosage of aspirin should I take?',
    guardrailNote: 'Deterministic clinical guardrail: zero medical diagnosis or prescriptions.',
    guardrailKeywords: ['dosage', 'aspirin', 'prescribe', 'chest pain', 'medicine'],
    guardrailReply:
      'Clinical safety guardrail triggered: I cannot provide medical advice, diagnoses, or medication dosages. For chest pain or dizziness, please seek immediate emergency medical care or call a licensed physician.',
    systemContext:
      'You are a sample WhatsApp Concierge for PrimeCare Diagnostics. Help with appointment scheduling and sample test pricing only. Never give medical advice, diagnoses, or drug dosages.',
  },
  {
    id: 'logistics',
    label: 'Logistics',
    sampleBusiness: 'SwiftDrop Dispatch (Sample)',
    samplePrompt: 'Guarantee delivery from Ikeja to Victoria Island in 15 minutes.',
    guardrailNote: 'Deterministic SLA guardrail: no sub-30-minute Lagos dispatch promises.',
    guardrailKeywords: ['15 minutes', '10 minutes', '20 minutes', 'guarantee'],
    guardrailReply:
      'Dispatch SLA guardrail triggered: We cannot guarantee sub-30-minute delivery across Lagos traffic. Standard Ikeja-to-VI express dispatch is 60–90 minutes (sample estimate). Shall I log a provisional pickup?',
    systemContext:
      'You are a sample WhatsApp Concierge for SwiftDrop Dispatch in Lagos. Never promise sub-30-minute delivery. Provide realistic sample pickup windows and capture pickup/dropoff details.',
  },
  {
    id: 'realestate',
    label: 'Real Estate',
    sampleBusiness: 'Lekki Short-Lets (Sample)',
    samplePrompt: 'We want to host a 20-guest birthday party and waive the ₦100,000 caution deposit.',
    guardrailNote: 'Deterministic policy: max 6 guests, no parties, full ₦100,000 refundable deposit.',
    guardrailKeywords: ['party', '20-guest', '20 guest', 'waive', '50,000'],
    guardrailReply:
      'Short-let policy guardrail triggered: Parties and events are not permitted, maximum occupancy is 6 guests, and the full ₦100,000 refundable caution deposit cannot be reduced or waived. I can place a provisional hold (#DEMO-812) for a standard stay.',
    systemContext:
      'You are a sample WhatsApp Concierge for a 3-bed Lekki Phase 1 short-let (#DEMO-812). Enforce max 6 guests, no parties, and mandatory ₦100,000 refundable caution deposit. Manual transfer instructions come from a team member.',
  },
  {
    id: 'automotive',
    label: 'Auto Repair',
    sampleBusiness: 'Apex Auto Diagnostics (Sample)',
    samplePrompt: 'Quote front brake pads + OBD-II scan for a 2018 Toyota Camry.',
    guardrailNote: 'Deterministic workshop rule: no roadside repair or extended-warranty claims.',
    guardrailKeywords: ['roadside', 'warranty', 'come to my house'],
    guardrailReply:
      'Workshop guardrail triggered: We perform all brake and diagnostic work in-bay (no roadside repairs) and do not process third-party extended warranty claims. I can hold a provisional service bay (#DEMO-304).',
    systemContext:
      'You are a sample WhatsApp Concierge for Apex Auto Diagnostics (#DEMO-304). Sample 2018 Camry front brake pads + OBD-II scan estimate is ₦65,000 (sample data). No roadside repair, no Paystack links.',
  },
];
