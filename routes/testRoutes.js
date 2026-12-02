const express = require('express');
const protect = require('../middleware/authMiddleware');
const Question = require('../models/Question');
const TestAttempt = require('../models/TestAttempt');
const {
  formatQuestionForClient,
  normalizeToOptionKey,
} = require('../utils/answerHelpers');

const router = express.Router();

router.use(protect);

const TEST_CATALOG_META = {
  'neet-2026': {
    title: 'NEET 2026 Exam Paper',
    category: 'NEET',
    year: '2026',
    description: 'Full-pattern NEET mock paper covering Physics, Chemistry, Botany, and Zoology.',
  },
  'reneet-2026': {
    title: 'ReNEET 2026 Exam Paper',
    category: 'NEETprep Test Series',
    year: '2026',
    description: 'High-yield NCERT revision test paper modeled on ReNEET difficulty.',
  },
};

const serializeAnswersMap = (answers) => {
  if (!answers) return {};
  if (answers instanceof Map) {
    return Object.fromEntries(answers.entries());
  }
  if (typeof answers === 'object' && !Array.isArray(answers)) {
    return { ...answers };
  }
  return {};
};

const serializeAttempt = (attempt) => {
  if (!attempt) return null;
  const obj = typeof attempt.toObject === 'function' ? attempt.toObject() : { ...attempt };
  return {
    ...obj,
    answers: serializeAnswersMap(attempt.answers || obj.answers),
  };
};

const mergeAnswersByMode = (mode, existingAnswers, incomingAnswers) => {
  const incoming =
    incomingAnswers &&
      typeof incomingAnswers === 'object' &&
      !Array.isArray(incomingAnswers)
      ? { ...incomingAnswers }
      : {};

  if (mode !== 'practice') {
    return incoming;
  }

  // In Practice Mode, once an option is selected for a question, lock it permanently
  const existing = serializeAnswersMap(existingAnswers);
  const merged = { ...incoming };
  Object.entries(existing).forEach(([qId, val]) => {
    if (val) {
      merged[qId] = val;
    }
  });
  return merged;
};

const SUBJECT_NAMES = ['Physics', 'Chemistry', 'Botany', 'Zoology'];

const capitalizeSubject = (raw = '') => {
  const found = SUBJECT_NAMES.find(
    (s) => s.toLowerCase() === String(raw).trim().toLowerCase()
  );
  return found || raw;
};

const parseVirtualTestId = (rawTestId = '') => {
  const str = String(rawTestId);
  if (str.startsWith('subject-')) {
    const subj = capitalizeSubject(str.slice('subject-'.length));
    return { kind: 'subject', subject: subj };
  }
  if (str.includes('__')) {
    const [baseTestId, rawSubj] = str.split('__');
    return {
      kind: 'paper-subject',
      baseTestId,
      subject: capitalizeSubject(rawSubj),
    };
  }
  return { kind: 'paper', baseTestId: str };
};

const resolveAttemptQuestions = async (attempt, testId) => {
  if (attempt?.customQuestionIds && attempt.customQuestionIds.length > 0) {
    return Question.find({ _id: { $in: attempt.customQuestionIds } }).sort({
      createdAt: 1,
    });
  }

  const parsed = parseVirtualTestId(testId || attempt?.testId);
  if (parsed.kind === 'subject') {
    return Question.find({ subject: parsed.subject }).sort({ createdAt: 1 });
  }
  if (parsed.kind === 'paper-subject') {
    return Question.find({
      testId: parsed.baseTestId,
      subject: parsed.subject,
    }).sort({ createdAt: 1 });
  }
  return Question.find({ testId: parsed.baseTestId }).sort({
    createdAt: 1,
  });
};

const resolveTestTitle = async (testId) => {
  const parsed = parseVirtualTestId(testId);
  if (parsed.kind === 'subject') {
    return `${parsed.subject} Mock Test`;
  }
  if (parsed.kind === 'paper-subject') {
    const baseTitle =
      TEST_CATALOG_META[parsed.baseTestId]?.title ||
      (await Question.findOne({ testId: parsed.baseTestId }).select('testTitle'))
        ?.testTitle ||
      parsed.baseTestId;
    return `${baseTitle} (${parsed.subject})`;
  }
  if (TEST_CATALOG_META[testId]?.title) {
    return TEST_CATALOG_META[testId].title;
  }
  const sampleQ = await Question.findOne({ testId }).select('testTitle');
  return sampleQ?.testTitle || 'NEET Mock Test';
};

// GET /api/test - List available mock exam papers aggregated from Questions
router.get('/', async (req, res) => {
  try {
    const { category, subject, chapter } = req.query;
    const matchFilter = {};

    if (category && category !== 'All') {
      matchFilter.category = category;
    }
    if (subject && subject !== 'All') {
      matchFilter.subject = subject;
    }
    if (chapter && chapter !== 'All') {
      matchFilter.chapter = chapter;
    }

    const [questions, allQuestionsForTotals] = await Promise.all([
      Question.find(matchFilter).sort({ createdAt: 1 }),
      Question.find({}).select('subject').lean(),
    ]);

    const subjectTotals = {
      Physics: 0,
      Chemistry: 0,
      Botany: 0,
      Zoology: 0,
    };
    allQuestionsForTotals.forEach((q) => {
      if (subjectTotals[q.subject] !== undefined) {
        subjectTotals[q.subject] += 1;
      }
    });

    const grouped = new Map();

    questions.forEach((q) => {
      if (!grouped.has(q.testId)) {
        const meta = TEST_CATALOG_META[q.testId] || {};
        grouped.set(q.testId, {
          _id: q.testId,
          testId: q.testId,
          title: q.testTitle || meta.title || q.testId,
          category: q.category || meta.category || 'NEET',
          year: meta.year || '2026',
          description: meta.description || '',
          subjects: new Set(),
          subjectCounts: {
            Physics: 0,
            Chemistry: 0,
            Botany: 0,
            Zoology: 0,
          },
          totalQuestions: 0,
          durationMinutes: 180,
        });
      }
      const entry = grouped.get(q.testId);
      entry.subjects.add(q.subject);
      if (entry.subjectCounts[q.subject] !== undefined) {
        entry.subjectCounts[q.subject] += 1;
      }
      entry.totalQuestions += 1;
    });

    const tests = Array.from(grouped.values()).map((item) => ({
      ...item,
      subjects: Array.from(item.subjects),
      durationMinutes: item.totalQuestions >= 180 ? 180 : Math.max(15, item.totalQuestions * 2),
    }));

    return res.status(200).json({ tests, subjectTotals });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to fetch mock tests.' });
  }
});

// GET /api/test/in-progress - Fetch user's latest unsubmitted attempt
router.get('/in-progress', async (req, res) => {
  try {
    const attempt = await TestAttempt.findOne({
      userId: req.user._id,
      status: 'in-progress',
    }).sort({ updatedAt: -1 });

    if (!attempt) {
      return res.status(200).json({ attempt: null });
    }

    return res.status(200).json({ attempt: serializeAttempt(attempt) });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to fetch in-progress test.' });
  }
});

// GET /api/test/history - All attempts (in-progress + submitted) for logged-in user
router.get('/history', async (req, res) => {
  try {
    const attempts = await TestAttempt.find({ userId: req.user._id }).sort({
      updatedAt: -1,
    });

    return res.status(200).json({
      attempts: attempts.map(serializeAttempt),
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to load attempt history.' });
  }
});

// POST /api/test/save-progress - Create or update in-progress attempt
router.post('/save-progress', async (req, res) => {
  try {
    const {
      attemptId,
      testId,
      testTitle,
      mode = 'test',
      answers = {},
      markedForReview = [],
      currentQuestionIndex,
      timeLeft,
    } = req.body;

    if (!testId && !attemptId) {
      return res
        .status(400)
        .json({ message: 'testId or attemptId is required.' });
    }

    let attempt = null;

    if (attemptId) {
      attempt = await TestAttempt.findOne({
        _id: attemptId,
        userId: req.user._id,
      });
    }

    if (!attempt && testId) {
      attempt = await TestAttempt.findOne({
        userId: req.user._id,
        testId,
        mode,
        status: 'in-progress',
      }).sort({ updatedAt: -1 });
    }

    const cleanAnswers =
      answers && typeof answers === 'object' && !Array.isArray(answers)
        ? answers
        : {};

    if (!attempt) {
      const resolvedTitle = testTitle || (await resolveTestTitle(testId));
      attempt = await TestAttempt.create({
        userId: req.user._id,
        testId,
        testTitle: resolvedTitle,
        mode: mode === 'practice' ? 'practice' : 'test',
        answers: cleanAnswers,
        markedForReview: Array.isArray(markedForReview) ? markedForReview : [],
        currentQuestionIndex:
          typeof currentQuestionIndex === 'number'
            ? Math.max(0, currentQuestionIndex)
            : 0,
        timeLeft: typeof timeLeft === 'number' ? Math.max(0, timeLeft) : 10800,
        status: 'in-progress',
      });
    } else {
      if (attempt.status === 'submitted') {
        return res
          .status(400)
          .json({ message: 'Cannot modify an already submitted attempt.' });
      }
      if (testTitle) {
        attempt.testTitle = testTitle;
      }
      attempt.answers = mergeAnswersByMode(
        attempt.mode,
        attempt.answers,
        cleanAnswers
      );
      if (Array.isArray(markedForReview)) {
        attempt.markedForReview = markedForReview;
      }
      if (typeof currentQuestionIndex === 'number') {
        attempt.currentQuestionIndex = Math.max(0, currentQuestionIndex);
      }
      if (typeof timeLeft === 'number') {
        attempt.timeLeft = Math.max(0, timeLeft);
      }
      await attempt.save();
    }

    return res.status(200).json({
      message: 'Progress saved.',
      attemptId: attempt._id,
      attempt: serializeAttempt(attempt),
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to save progress.' });
  }
});

// POST /api/test/submit - Evaluate NEET score (+4/-1/0) and finalize attempt
router.post('/submit', async (req, res) => {
  try {
    const {
      attemptId,
      testId,
      testTitle,
      mode = 'test',
      answers = {},
      markedForReview = [],
      currentQuestionIndex,
      timeLeft = 0,
    } = req.body;

    if (!testId && !attemptId) {
      return res
        .status(400)
        .json({ message: 'testId or attemptId is required.' });
    }

    let attempt = null;
    if (attemptId) {
      attempt = await TestAttempt.findOne({
        _id: attemptId,
        userId: req.user._id,
      });
    }

    if (!attempt && testId) {
      attempt = await TestAttempt.findOne({
        userId: req.user._id,
        testId,
        mode,
        status: 'in-progress',
      }).sort({ updatedAt: -1 });
    }

    const effectiveTestId = attempt?.testId || testId;
    const effectiveMode = attempt?.mode || (mode === 'practice' ? 'practice' : 'test');
    const questions = await resolveAttemptQuestions(attempt, effectiveTestId);

    if (attempt && attempt.status === 'submitted') {
      const totalQuestions = questions.length;
      const attemptedCount = attempt.correctCount + attempt.wrongCount;
      const accuracy =
        attemptedCount > 0
          ? Number(((attempt.correctCount / attemptedCount) * 100).toFixed(1))
          : 0;
      return res.status(200).json({
        message: 'Test already submitted.',
        attemptId: attempt._id,
        score: attempt.score,
        correctCount: attempt.correctCount,
        wrongCount: attempt.wrongCount,
        unattemptedCount: attempt.unattemptedCount,
        totalQuestions,
        accuracy,
        attempt: serializeAttempt(attempt),
      });
    }

    const submittedAnswers = mergeAnswersByMode(
      effectiveMode,
      attempt?.answers,
      answers && typeof answers === 'object' && !Array.isArray(answers)
        ? answers
        : serializeAnswersMap(attempt?.answers)
    );

    let correctCount = 0;
    let wrongCount = 0;
    let unattemptedCount = 0;

    questions.forEach((q) => {
      const qId = String(q._id);
      const rawSelected = submittedAnswers[qId];
      const selectedKey = normalizeToOptionKey(rawSelected, q.options);
      const correctKey = normalizeToOptionKey(q.correctOption, q.options);

      if (!selectedKey) {
        unattemptedCount += 1;
      } else if (selectedKey === correctKey) {
        correctCount += 1;
      } else {
        wrongCount += 1;
      }
    });

    const score = correctCount * 4 - wrongCount * 1;
    const totalQuestions = questions.length;
    const attemptedCount = correctCount + wrongCount;
    const accuracy =
      attemptedCount > 0
        ? Number(((correctCount / attemptedCount) * 100).toFixed(1))
        : 0;

    if (!attempt) {
      const resolvedTitle =
        testTitle || (await resolveTestTitle(effectiveTestId));
      attempt = await TestAttempt.create({
        userId: req.user._id,
        testId: effectiveTestId,
        testTitle: resolvedTitle,
        mode: mode === 'practice' ? 'practice' : 'test',
        answers: submittedAnswers,
        markedForReview: Array.isArray(markedForReview) ? markedForReview : [],
        currentQuestionIndex:
          typeof currentQuestionIndex === 'number'
            ? Math.max(0, currentQuestionIndex)
            : 0,
        timeLeft: Math.max(0, Number(timeLeft) || 0),
        status: 'submitted',
        score,
        correctCount,
        wrongCount,
        unattemptedCount,
      });
    } else {
      if (testTitle) {
        attempt.testTitle = testTitle;
      }
      attempt.answers = submittedAnswers;
      if (Array.isArray(markedForReview)) {
        attempt.markedForReview = markedForReview;
      }
      if (typeof currentQuestionIndex === 'number') {
        attempt.currentQuestionIndex = Math.max(0, currentQuestionIndex);
      }
      attempt.timeLeft = Math.max(0, Number(timeLeft) || 0);
      attempt.status = 'submitted';
      attempt.score = score;
      attempt.correctCount = correctCount;
      attempt.wrongCount = wrongCount;
      attempt.unattemptedCount = unattemptedCount;
      await attempt.save();
    }

    return res.status(200).json({
      message: 'Test submitted successfully.',
      attemptId: attempt._id,
      score,
      correctCount,
      wrongCount,
      unattemptedCount,
      totalQuestions,
      accuracy,
      attempt: serializeAttempt(attempt),
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to submit test.' });
  }
});

// GET /api/test/result/:attemptId - Detailed attempt result with explanations
router.get('/result/:attemptId', async (req, res) => {
  try {
    const attempt = await TestAttempt.findOne({
      _id: req.params.attemptId,
      userId: req.user._id,
    });

    if (!attempt) {
      return res.status(404).json({ message: 'Test attempt not found.' });
    }

    if (attempt.status !== 'submitted') {
      return res.status(400).json({
        message: 'Test has not been submitted yet. Submit the test to view answers and explanations.',
      });
    }

    const questions = await resolveAttemptQuestions(attempt, attempt.testId);
    const answersMap = serializeAnswersMap(attempt.answers);

    const review = questions.map((q) => {
      const qId = String(q._id);
      const selectedOption = normalizeToOptionKey(answersMap[qId], q.options);
      const correctOption = normalizeToOptionKey(q.correctOption, q.options);

      let status = 'unattempted';
      if (selectedOption) {
        status = selectedOption === correctOption ? 'correct' : 'incorrect';
      }

      return {
        questionId: q._id,
        subject: q.subject,
        chapter: q.chapter,
        questionText: q.questionText,
        options: q.options,
        selectedOption,
        correctOption,
        explanation: q.explanation,
        status,
      };
    });

    const totalQuestions = questions.length;
    const attemptedCount = attempt.correctCount + attempt.wrongCount;
    const accuracy =
      attemptedCount > 0
        ? Number(((attempt.correctCount / attemptedCount) * 100).toFixed(1))
        : 0;

    return res.status(200).json({
      result: {
        ...serializeAttempt(attempt),
        totalQuestions,
        maxScore: totalQuestions * 4,
        accuracy,
        review,
      },
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to load test result.' });
  }
});

// POST /api/test/custom - Create a custom test from selected subjects & chapters
router.post('/custom', async (req, res) => {
  try {
    const {
      title = 'Custom NEET Mock Test',
      subjects = [],
      chapters = {},
      questionCount = 45,
      durationMinutes = 45,
      mode = 'practice',
    } = req.body;

    if (!Array.isArray(subjects) || subjects.length === 0) {
      return res
        .status(400)
        .json({ message: 'Please select at least one subject.' });
    }

    const orConditions = subjects.map((subj) => {
      const chap = chapters?.[subj];
      if (chap && chap !== 'All') {
        return { subject: subj, chapter: chap };
      }
      return { subject: subj };
    });

    const matchingQuestions = await Question.find({ $or: orConditions }).limit(
      Number(questionCount) || 45
    );

    if (matchingQuestions.length === 0) {
      return res.status(404).json({
        message: 'No questions matched your selected subjects and chapters.',
      });
    }

    const customTestId = `custom-${Date.now()}`;
    const attempt = await TestAttempt.create({
      userId: req.user._id,
      testId: customTestId,
      testTitle: title,
      mode: mode === 'practice' ? 'practice' : 'test',
      customQuestionIds: matchingQuestions.map((q) => q._id),
      timeLeft: (Number(durationMinutes) || 45) * 60,
      status: 'in-progress',
    });

    const includeAnswers = mode === 'practice';

    return res.status(201).json({
      test: {
        _id: customTestId,
        testId: customTestId,
        attemptId: attempt._id,
        title,
        durationMinutes: Number(durationMinutes) || 45,
        totalQuestions: matchingQuestions.length,
        questions: matchingQuestions.map((q) =>
          formatQuestionForClient(q, includeAnswers)
        ),
      },
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to create custom test.' });
  }
});

// GET /api/test/:testId - Load test paper & questions (must be defined last)
router.get('/:testId', async (req, res) => {
  try {
    const rawTestId = req.params.testId;
    const subjectFilter = req.query.subject;
    const effectiveTestId =
      subjectFilter &&
        subjectFilter !== 'All' &&
        !rawTestId.startsWith('subject-') &&
        !rawTestId.includes('__')
        ? `${rawTestId}__${String(subjectFilter).toLowerCase()}`
        : rawTestId;

    const mode = req.query.mode === 'practice' ? 'practice' : 'test';
    const includeAnswers = mode === 'practice';

    let attempt = await TestAttempt.findOne({
      userId: req.user._id,
      testId: effectiveTestId,
      mode,
      status: 'in-progress',
    }).sort({ updatedAt: -1 });

    if (!attempt && effectiveTestId.startsWith('custom-')) {
      attempt = await TestAttempt.findOne({
        userId: req.user._id,
        testId: effectiveTestId,
      }).sort({ updatedAt: -1 });
    }

    const questions = await resolveAttemptQuestions(attempt, effectiveTestId);

    if (!questions || questions.length === 0) {
      return res
        .status(404)
        .json({ message: `No questions found for test "${effectiveTestId}".` });
    }

    const title =
      attempt?.testTitle || (await resolveTestTitle(effectiveTestId));
    const meta = TEST_CATALOG_META[rawTestId] || {};
    const durationMinutes =
      questions.length >= 180 ? 180 : Math.max(15, questions.length * 2);

    // Ensure an in-progress TestAttempt exists as soon as a user opens/starts a test
    if (!attempt) {
      attempt = await TestAttempt.create({
        userId: req.user._id,
        testId: effectiveTestId,
        testTitle: title,
        mode,
        answers: {},
        markedForReview: [],
        currentQuestionIndex: 0,
        timeLeft: durationMinutes * 60,
        status: 'in-progress',
      });
    }

    return res.status(200).json({
      test: {
        _id: effectiveTestId,
        testId: effectiveTestId,
        attemptId: attempt._id,
        title,
        category: questions[0].category || meta.category || 'NEET',
        totalQuestions: questions.length,
        durationMinutes,
        questions: questions.map((q) =>
          formatQuestionForClient(q, includeAnswers)
        ),
      },
      attempt: serializeAttempt(attempt),
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to load test paper.' });
  }
});

module.exports = router;
