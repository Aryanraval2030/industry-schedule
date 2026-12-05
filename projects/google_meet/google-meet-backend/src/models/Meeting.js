import mongoose from 'mongoose';

const meetingSchema = new mongoose.Schema(
  {
    meetingId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      maxlength: [150, 'Meeting title cannot exceed 150 characters'],
      default: 'Instant Meeting'
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    startTime: {
      type: Date,
      default: Date.now
    },
    endTime: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ['scheduled', 'active', 'ended'],
      default: 'active',
      index: true
    },
    permissions: {
      allowMic: {
        type: Boolean,
        default: true
      },
      allowCamera: {
        type: Boolean,
        default: true
      },
      allowScreenShare: {
        type: Boolean,
        default: true
      }
    }
  },
  {
    timestamps: true
  }
);

const Meeting = mongoose.model('Meeting', meetingSchema);
export default Meeting;
