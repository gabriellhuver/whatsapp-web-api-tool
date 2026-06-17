const mongoose = require('mongoose');
const { LOG_LEVEL } = require('../config/constants');

const instanceLogSchema = new mongoose.Schema(
  {
    instanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Instance',
      required: true,
      index: true,
    },
    level: {
      type: String,
      enum: Object.values(LOG_LEVEL),
      default: LOG_LEVEL.INFO,
      index: true,
    },
    event: {
      type: String,
      default: null,
      index: true,
    },
    message: {
      type: String,
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

instanceLogSchema.index({ instanceId: 1, createdAt: -1 });

module.exports = mongoose.model('InstanceLog', instanceLogSchema);
