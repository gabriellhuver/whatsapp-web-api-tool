const mongoose = require('mongoose');
const { INSTANCE_STATUS } = require('../config/constants');

const instanceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(INSTANCE_STATUS),
      default: INSTANCE_STATUS.CREATED,
      index: true,
    },
    phoneNumber: {
      type: String,
      default: null,
      index: true,
    },
    pushName: {
      type: String,
      default: null,
    },
    profilePicture: {
      type: String,
      default: null,
    },
    platform: {
      type: String,
      default: null,
    },
    deviceInfo: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    battery: {
      type: Number,
      default: null,
    },
    uptime: {
      type: Number,
      default: 0,
    },
    connectedAt: {
      type: Date,
      default: null,
    },
    disconnectedAt: {
      type: Date,
      default: null,
    },
    lastActivityAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
    autoStart: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

instanceSchema.index({ createdAt: -1 });
instanceSchema.index({ status: 1, updatedAt: -1 });

module.exports = mongoose.model('Instance', instanceSchema);
