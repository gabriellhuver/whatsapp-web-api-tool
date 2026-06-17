const RefreshToken = require('../models/RefreshToken');

class RefreshTokenRepository {
  async create(data) {
    return RefreshToken.create(data);
  }

  async findByToken(token) {
    return RefreshToken.findOne({ token, revokedAt: null });
  }

  async revokeByToken(token) {
    return RefreshToken.findOneAndUpdate(
      { token },
      { revokedAt: new Date() },
      { new: true }
    );
  }

  async revokeAllByUserId(userId) {
    return RefreshToken.updateMany(
      { userId, revokedAt: null },
      { revokedAt: new Date() }
    );
  }
}

module.exports = RefreshTokenRepository;
