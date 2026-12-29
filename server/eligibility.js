'use strict';

const { SCHOLARSHIPS } = require('./scholarships');

const ALLOWED_LEVELS = new Set(['School', 'Undergraduate', 'Postgraduate', 'Research']);
const ALLOWED_CATEGORIES = new Set(['SC', 'ST', 'OBC', 'Minority', 'General / EWS']);
const ALLOWED_GENDERS = new Set(['Female', 'Male', 'Other']);

function formatINR(value) {
  return '₹' + Number(value).toLocaleString('en-IN');
}

function validateStudentInput(raw) {
  const errors = {};
  const input = raw || {};

  const state = String(input.state ?? '').trim();
  const district = String(input.district ?? '').trim().slice(0, 100);
  const level = String(input.level ?? '').trim();
  const course = String(input.course ?? '').trim().slice(0, 120);
  const category = String(input.category ?? '').trim();
  const gender = String(input.gender ?? 'Other').trim();
  const disability = String(input.disability ?? 'No').trim() === 'Yes' ? 'Yes' : 'No';

  const ageRaw = input.age;
  const age = ageRaw === '' || ageRaw === null || ageRaw === undefined ? NaN : Number(ageRaw);

  const incomeRaw = input.income;
  const income = incomeRaw === '' || incomeRaw === null || incomeRaw === undefined ? NaN : Number(String(incomeRaw).replace(/[,₹\s]/g, ''));

  const marksRaw = input.marks;
  const marks = marksRaw === '' || marksRaw === null || marksRaw === undefined ? NaN : Number(String(marksRaw).replace(/%/g, '').trim());

  if (!state) {
    errors.state = 'Please select your state / domicile.';
  }
  if (!level || !ALLOWED_LEVELS.has(level)) {
    errors.level = 'Please select a valid study level (School, Undergraduate, Postgraduate, or Research).';
  }
  if (!category || !ALLOWED_CATEGORIES.has(category)) {
    errors.category = 'Please select your category / caste group.';
  }
  if (!Number.isFinite(age) || age < 5 || age > 80 || !Number.isInteger(age)) {
    errors.age = 'Please enter a valid whole-number age between 5 and 80.';
  }
  if (!Number.isFinite(income) || income < 0 || income > 100000000) {
    errors.income = 'Please enter a valid annual family income in ₹ (0 or higher).';
  }
  if (!Number.isFinite(marks) || marks < 0 || marks > 100) {
    errors.marks = 'Please enter valid marks percentage between 0 and 100.';
  }
  if (gender && !ALLOWED_GENDERS.has(gender)) {
    errors.gender = 'Please choose a valid gender option.';
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    data: {
      state: state.slice(0, 80),
      district,
      level,
      course,
      category,
      age: Number.isFinite(age) ? age : null,
      income: Number.isFinite(income) ? Math.round(income) : null,
      marks: Number.isFinite(marks) ? Math.round(marks * 100) / 100 : null,
      gender: ALLOWED_GENDERS.has(gender) ? gender : 'Other',
      disability
    }
  };
}

function evaluateScholarship(scheme, student) {
  const c = scheme.criteria;
  const checks = [];
  const passedReasons = [];
  const failedReasons = [];

  // 1. State / domicile
  const stateMatch = c.states.includes('National') || c.states.includes(student.state);
  const stateDetail = c.states.includes('National')
    ? `Open to students across India (your state: ${student.state})`
    : stateMatch
      ? `Matches required domicile: ${c.states.join(' / ')}`
      : `Restricted to ${c.states.join(' / ')} residents (you selected ${student.state})`;
  checks.push({ label: 'State', passed: stateMatch, detail: stateDetail });
  (stateMatch ? passedReasons : failedReasons).push(stateDetail);

  // 2. Study level
  const levelMatch = c.levels.includes(student.level);
  const levelDetail = levelMatch
    ? `Covers ${student.level} level`
    : `Available for ${c.levels.join(' / ')} only (you selected ${student.level})`;
  checks.push({ label: 'Study level', passed: levelMatch, detail: levelDetail });
  (levelMatch ? passedReasons : failedReasons).push(levelDetail);

  // 3. Category / caste
  const catMatch = c.categories.includes('All') || c.categories.includes(student.category);
  const catDetail = c.categories.includes('All')
    ? `Open to all categories (your category: ${student.category})`
    : catMatch
      ? `Matches eligible category: ${c.categories.join(', ')}`
      : `Only for ${c.categories.join(', ')} (you selected ${student.category})`;
  checks.push({ label: 'Category / Caste', passed: catMatch, detail: catDetail });
  (catMatch ? passedReasons : failedReasons).push(catDetail);

  // 4. Annual family income
  const incomeMatch = c.maxIncome === null || student.income <= c.maxIncome;
  const incomeDetail = c.maxIncome === null
    ? 'No strict family income ceiling listed'
    : incomeMatch
      ? `Family income ${formatINR(student.income)} is within the ${formatINR(c.maxIncome)} limit`
      : `Family income ${formatINR(student.income)} exceeds the ${formatINR(c.maxIncome)} ceiling`;
  checks.push({ label: 'Family income', passed: incomeMatch, detail: incomeDetail });
  (incomeMatch ? passedReasons : failedReasons).push(incomeDetail);

  // 5. Marks / percentage
  const marksMatch = c.minMarks === null || student.marks >= c.minMarks;
  const marksDetail = c.minMarks === null
    ? 'No fixed minimum percentage listed'
    : marksMatch
      ? `Marks ${student.marks}% meet the ${c.minMarks}% minimum requirement`
      : `Marks ${student.marks}% are below the ${c.minMarks}% minimum requirement`;
  checks.push({ label: 'Marks', passed: marksMatch, detail: marksDetail });
  (marksMatch ? passedReasons : failedReasons).push(marksDetail);

  // 6. Age
  const ageMatch =
    (c.minAge === null || student.age >= c.minAge) &&
    (c.maxAge === null || student.age <= c.maxAge);
  const ageRangeLabel = `${c.minAge ?? 0}–${c.maxAge ?? 'any'} yrs`;
  const ageDetail = ageMatch
    ? `Age ${student.age} falls within the typical ${ageRangeLabel} range`
    : `Age ${student.age} is outside the typical ${ageRangeLabel} range`;
  checks.push({ label: 'Age', passed: ageMatch, detail: ageDetail });
  (ageMatch ? passedReasons : failedReasons).push(ageDetail);

  // 7. Gender (only added as a blocker if restricted)
  if (c.gender && c.gender !== 'Any') {
    const genderMatch = student.gender === c.gender;
    const genderDetail = genderMatch
      ? `Matches gender requirement (${c.gender})`
      : `Specifically for ${c.gender} students (you selected ${student.gender === 'Other' ? 'Prefer not to say / Other' : student.gender})`;
    checks.push({ label: 'Gender', passed: genderMatch, detail: genderDetail });
    (genderMatch ? passedReasons : failedReasons).push(genderDetail);
  }

  // 8. Disability (only added if scheme requires it)
  if (c.requiresDisability) {
    const disMatch = student.disability === 'Yes';
    const disDetail = disMatch
      ? 'Matches benchmark disability requirement'
      : 'Restricted to students with benchmark disability (40%+)';
    checks.push({ label: 'Disability', passed: disMatch, detail: disDetail });
    (disMatch ? passedReasons : failedReasons).push(disDetail);
  }

  const eligible = checks.every((item) => item.passed);
  const whySummary = eligible
    ? `Eligible — meets all ${checks.length} key guiding criteria (${student.state}, ${student.level}, ${student.category}, ${formatINR(student.income)}, ${student.marks}%, age ${student.age}).`
    : `Not eligible — ${failedReasons.length} ${failedReasons.length === 1 ? 'requirement' : 'requirements'} did not match: ${failedReasons.join('; ')}.`;

  return {
    id: scheme.id,
    name: scheme.name,
    provider: scheme.provider,
    level: scheme.level,
    type: scheme.type,
    state: scheme.state,
    url: scheme.url,
    portalName: scheme.portalName,
    awardHint: scheme.awardHint,
    courseHint: scheme.courseHint,
    specialNote: scheme.specialNote,
    applySteps: scheme.applySteps,
    status: eligible ? 'Eligible' : 'Not Eligible',
    eligible,
    whySummary,
    passedReasons,
    failedReasons,
    checks
  };
}

function evaluateAllScholarships(rawInput) {
  const validation = validateStudentInput(rawInput);
  if (!validation.ok) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields before checking eligibility.',
      errors: validation.errors
    };
  }

  const student = validation.data;
  const results = SCHOLARSHIPS.map((scheme) => evaluateScholarship(scheme, student));

  // Put eligible scholarships first, then sort alphabetically by name
  results.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const eligibleCount = results.filter((r) => r.eligible).length;
  const notEligibleCount = results.length - eligibleCount;

  return {
    status: eligibleCount > 0 ? 'eligible' : 'not_eligible',
    message:
      eligibleCount > 0
        ? `Great news! You appear eligible for ${eligibleCount} out of ${results.length} scholarships based on your profile.`
        : `No exact matches found among the ${results.length} listed scholarships. Review the "Not Eligible" reasons below to see which rules blocked a match.`,
    summary: {
      total: results.length,
      eligible: eligibleCount,
      notEligible: notEligibleCount,
      matchRate: Math.round((eligibleCount / results.length) * 100)
    },
    profileUsed: student,
    results
  };
}

module.exports = {
  validateStudentInput,
  evaluateAllScholarships
};
