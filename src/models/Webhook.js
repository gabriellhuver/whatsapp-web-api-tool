const mongoose = require('mongoose');

const webhookSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    secret: {
      type: String,
      default: null,
    },
    events: {
      type: [String],
      required: true,
      default: [],
    },
    instanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Instance',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    lastTriggeredAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.secret;
        return ret;
      },
    },
  }
);

webhookSchema.index({ isActive: 1, events: 1 });
webhookSchema.index({ instanceId: 1 });

module.exports = mongoose.model('Webhook', webhookSchema);
