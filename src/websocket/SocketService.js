class SocketService {
  constructor() {
    this.io = null;
  }

  initialize(io) {
    this.io = io;
  }

  emitInstance(instanceId, event, data) {
    if (!this.io) return;
    const payload = { instanceId, ...data };
    this.io.to(`instance:${instanceId}`).emit(event, payload);
    this.io.to('dashboard').emit(event, payload);
  }

  emitToRoom(room, event, data) {
    if (!this.io) return;
    this.io.to(room).emit(event, data);
  }

  emitGlobal(event, data) {
    if (!this.io) return;
    this.io.emit(event, data);
  }

  getIO() {
    return this.io;
  }
}

module.exports = SocketService;
