import mongoose from 'mongoose';

const recordingSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting',
      required: true,
      index: true
    },
    startedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    status: {
      type: String,
      enum: ['recording', 'stopped', 'uploaded', 'failed'],
      default: 'recording'
    },
    startedAt: {
      type: Date,
      default: Date.now
    },
    stoppedAt: {
      type: Date,
      default: null
    },
    duration: {
      type: Number,
      default: 0
    },
    originalName: {
      type: String,
      default: null
    },
    fileName: {
      type: String,
      default: null
    },
    mimeType: {
      type: String,
      default: null
    },
    size: {
      type: Number,
      default: 0
    },
    filePath: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

const Recording = mongoose.model('Recording', recordingSchema);
export default Recording;
