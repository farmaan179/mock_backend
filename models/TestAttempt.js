const mongoose = require('mongoose');

const testAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    testId: {
      type: String,
      required: true,
      trim: true,
    },
    testTitle: {
      type: String,
      default: 'NEET Mock Test',
      trim: true,
    },
    mode: {
      type: String,
      enum: ['practice', 'test'],
      default: 'test',
    },
    answers: {
      type: Map,
      of: String,
      default: {},
    },
    markedForReview: {
      type: [String],
      default: [],
    },
    currentQuestionIndex: {
      type: Number,
      default: 0,
    },
    customQuestionIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
      },
    ],
    timeLeft: {
      type: Number,
      default: 10800,
    },
    status: {
      type: String,
      enum: ['in-progress', 'submitted'],
      default: 'in-progress',
    },
    score: {
      type: Number,
      default: 0,
    },
    correctCount: {
      type: Number,
      default: 0,
    },
    wrongCount: {
      type: Number,
      default: 0,
    },
    unattemptedCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TestAttempt', testAttemptSchema);

