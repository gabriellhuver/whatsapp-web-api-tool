const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config');
const AppError = require('../utils/AppError');

class AuthService {
  constructor({ userRepository, refreshTokenRepository }) {
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  generateAccessToken(user) {
    return jwt.sign(
      { sub: user.id || user._id.toString(), email: user.email, role: user.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
  }

  generateRefreshToken() {
    return crypto.randomBytes(64).toString('hex');
  }

  verifyAccessToken(token) {
    try {
      return jwt.verify(token, config.jwt.secret);
    } catch {
      throw new AppError('Invalid or expired token', 401);
    }
  }

  async login(email, password) {
    const user = await this.userRepository.findByEmail(email);
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid credentials', 401);
    }

    if (!user.isActive) {
      throw new AppError('Account is disabled', 403);
    }

    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken();

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.refreshTokenRepository.create({
      userId: user._id,
      token: refreshToken,
      expiresAt,
    });

    await this.userRepository.updateById(user._id, { lastLoginAt: new Date() });

    return {
      user: user.toJSON(),
      accessToken,
      refreshToken,
      expiresIn: config.jwt.expiresIn,
    };
  }

  async refresh(refreshToken) {
    const stored = await this.refreshTokenRepository.findByToken(refreshToken);
    if (!stored || stored.expiresAt < new Date()) {
      throw new AppError('Invalid refresh token', 401);
    }

    const user = await this.userRepository.findById(stored.userId);
    if (!user || !user.isActive) {
      throw new AppError('User not found or inactive', 401);
    }

    await this.refreshTokenRepository.revokeByToken(refreshToken);

    const accessToken = this.generateAccessToken(user);
    const newRefreshToken = this.generateRefreshToken();

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.refreshTokenRepository.create({
      userId: user._id,
      token: newRefreshToken,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn: config.jwt.expiresIn,
    };
  }

  async logout(refreshToken) {
    if (refreshToken) {
      await this.refreshTokenRepository.revokeByToken(refreshToken);
    }
    return { success: true };
  }

  async seedAdmin() {
    const count = await this.userRepository.count();
    if (count > 0) return null;

    const user = await this.userRepository.create({
      email: config.admin.email,
      password: config.admin.password,
      name: 'Administrator',
      role: 'admin',
    });

    return user;
  }
}

module.exports = AuthService;
