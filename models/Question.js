const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    testId: {
      type: String,
      required: [true, 'testId is required'],
      index: true,
      trim: true,
    },
    testTitle: {
      type: String,
      trim: true,
      default: 'NEET Mock Paper',
    },
    category: {
      type: String,
      trim: true,
      default: 'NEET',
    },
    subject: {
      type: String,
      enum: ['Botany', 'Chemistry', 'Physics', 'Zoology'],
      required: [true, 'Subject is required'],
    },
    chapter: {
      type: String,
      required: [true, 'Chapter is required'],
      trim: true,
    },
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
    },
    options: {
      type: [String],
      required: [true, 'Options are required'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4,
        message: 'Each question must have exactly 4 options',
      },
    },
    correctOption: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, 'correctOption is required'],
    },
    explanation: {
      type: String,
      required: [true, 'Explanation is required'],
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Question', questionSchema);

