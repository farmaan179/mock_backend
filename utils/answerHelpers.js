const OPTION_KEYS = ['A', 'B', 'C', 'D'];

const normalizeToOptionKey = (rawValue, options = []) => {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return '';
  }

  if (typeof rawValue === 'number' && rawValue >= 0 && rawValue < 4) {
    return OPTION_KEYS[rawValue];
  }

  const trimmed = String(rawValue).trim();
  const upper = trimmed.toUpperCase();

  if (OPTION_KEYS.includes(upper)) {
    return upper;
  }

  if (/^[0-3]$/.test(trimmed)) {
    return OPTION_KEYS[Number(trimmed)];
  }

  if (Array.isArray(options)) {
    const idx = options.findIndex(
      (opt) => String(opt).trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (idx >= 0 && idx < 4) {
      return OPTION_KEYS[idx];
    }
  }

  return upper;
};

const formatQuestionForClient = (q, includeAnswer = true) => {
  const obj = typeof q.toObject === 'function' ? q.toObject() : { ...q };
  const correctKey = normalizeToOptionKey(obj.correctOption, obj.options);

  const formatted = {
    _id: obj._id,
    testId: obj.testId,
    testTitle: obj.testTitle,
    category: obj.category,
    subject: obj.subject,
    chapter: obj.chapter,
    questionText: obj.questionText,
    options: obj.options,
  };

  if (includeAnswer) {
    formatted.correctOption = correctKey;
    formatted.correctIndex = OPTION_KEYS.indexOf(correctKey);
    formatted.explanation = obj.explanation;
  }

  return formatted;
};

module.exports = {
  OPTION_KEYS,
  normalizeToOptionKey,
  formatQuestionForClient,
};

