const express = require('express');
const Question = require('../models/Question');
const { seedQuestionsIfEmpty } = require('../utils/seedQuestions');
const { formatQuestionForClient } = require('../utils/answerHelpers');

const router = express.Router();

// GET /api/questions?subject=&chapter=&testId=&mode=
router.get('/', async (req, res) => {
  try {
    const { subject, chapter, testId, mode } = req.query;
    const filter = {};

    if (subject && subject !== 'All') {
      filter.subject = subject;
    }
    if (chapter && chapter !== 'All') {
      filter.chapter = chapter;
    }
    if (testId) {
      filter.testId = testId;
    }

    const includeAnswer = mode !== 'test';
    const questions = await Question.find(filter).sort({ createdAt: 1 });
    return res.status(200).json({
      count: questions.length,
      questions: questions.map((q) => formatQuestionForClient(q, includeAnswer)),
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to fetch questions.' });
  }
});

// POST /api/questions/seed
router.post('/seed', async (req, res) => {
  try {
    const result = await seedQuestionsIfEmpty();
    return res.status(result.seeded ? 201 : 200).json({
      message: result.seeded
        ? `Successfully seeded ${result.count} NEET sample questions.`
        : `Database already contains ${result.count} questions; skipping seed.`,
      ...result,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || 'Failed to seed questions.' });
  }
});

module.exports = router;

