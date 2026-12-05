import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema(
  {
    meeting: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Meeting',
      required: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    role: {
      type: String,
      enum: ['host', 'participant'],
      default: 'participant'
    },
    socketId: {
      type: String,
      default: null
    },
    status: {
      type: String,
      enum: ['active', 'left', 'removed'],
      default: 'active'
    },
    isMuted: {
      type: Boolean,
      default: false
    },
    isCameraOn: {
      type: Boolean,
      default: true
    },
    isScreenSharing: {
      type: Boolean,
      default: false
    },
    isHandRaised: {
      type: Boolean,
      default: false
    },
    handRaisedAt: {
      type: Date,
      default: null
    },
    isOnline: {
      type: Boolean,
      default: true
    },
    lastSeen: {
      type: Date,
      default: Date.now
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
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    leftAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

participantSchema.index({ meeting: 1, user: 1 }, { unique: true });

const Participant = mongoose.model('Participant', participantSchema);
export default Participant;
