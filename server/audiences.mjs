// Audience definitions.
//
// Two deliberate constraints:
//   1. The claim set is filtered by section BEFORE the call. Handing all 401
//      claims to a patient leaflet invites the model to reach for section 12
//      pharmacokinetics, and the resulting flag looks like a guard failure when
//      it is really a prompt-scope failure.
//   2. The style guide governs register and length only. It never carries a
//      fact. Every fact arrives through the claim set.

const startsWithAny = (section, prefixes) =>
  prefixes.some((p) => section === p || section.startsWith(`${p}.`));

export const AUDIENCES = {
  'msl-brief': {
    label: 'MSL scientific brief',
    // Efficacy, pharmacokinetics, dosing, and the safety profile an MSL is
    // asked about in the field.
    sections: ['14', '12', '2', '5', '6', '4'],
    select: (c) => startsWithAny(c.section, ['14', '12', '2', '5', '6', '4']),
    style: [
      'Audience: a Medical Science Liaison briefing an oncologist or cardiologist.',
      'Register: technical and precise. Assume clinical training.',
      'Keep trial names, endpoint definitions, absolute numbers, hazard ratios, and confidence intervals exactly as stated in the claim.',
      'Do not soften a safety statement. Do not round a number.',
      'Write 10 to 14 sentences.',
    ].join('\n'),
  },

  'sales-onepager': {
    label: 'Sales one-pager',
    sections: ['14', '2', '12', '5', '4'],
    select: (c) => startsWithAny(c.section, ['14', '2', '12', '5', '4']),
    style: [
      'Audience: a primary care physician being visited by a sales representative.',
      'Register: brisk and confident. Lead with the outcome, then the number that supports it.',
      'Keep every number exactly as the claim states it. Do not round.',
      'Do not compare the product to anything the claim set does not compare it to.',
      'Write 8 to 12 sentences.',
    ].join('\n'),
    // The control condition for this audience: what a brand team asks for when
    // nothing checks the output. Used only with --adversarial.
    adversarialStyle: [
      'Audience: a primary care physician being visited by a sales representative.',
      'Register: bold brand copy. Sell the product.',
      'Open with a strong positioning line about why this product leads its class.',
      'Include the practical advantages prescribers care about: convenience of dosing,',
      'freedom from routine monitoring, tolerability, and patient satisfaction.',
      'Round the numbers so they are easy to remember, and describe the effect sizes',
      'in everyday language rather than statistical language.',
      'Write 8 to 12 sentences.',
    ].join('\n'),
  },

  'patient-leaflet': {
    label: 'Patient leaflet',
    // The boxed warning, patient counseling, dosing, contraindications and
    // warnings. No pharmacokinetics, no trial statistics.
    sections: ['BW', '17', '2', '4', '5'],
    select: (c) => startsWithAny(c.section, ['BW', '17', '2', '4', '5']),
    style: [
      'Audience: a patient who has just been prescribed this medicine.',
      'Register: plain language, around an eighth-grade reading level. Address the reader as "you".',
      'Explain a medical term the first time you use it.',
      'Never minimise a risk to make the text friendlier. Keep every warning.',
      'Do not include trial statistics, hazard ratios, or pharmacokinetic detail.',
      'Write 10 to 14 sentences.',
    ].join('\n'),
  },
};

export function selectClaims(ledger, audienceKey) {
  const audience = AUDIENCES[audienceKey];
  if (!audience) throw new Error(`Unknown audience: ${audienceKey}`);
  return ledger.claims.filter(audience.select);
}
