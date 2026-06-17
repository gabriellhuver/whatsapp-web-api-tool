const mongoose = require('mongoose');

const instanceEventSchema = new mongoose.Schema(
  {
    instanceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Instance',
      required: true,
      index: true,
    },
    event: {
      type: String,
      required: true,
      index: true,
    },
    payload: {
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

instanceEventSchema.index({ instanceId: 1, createdAt: -1 });
instanceEventSchema.index({ event: 1, createdAt: -1 });

module.exports = mongoose.model('InstanceEvent', instanceEventSchema);
