const User = require('../models/User');

class UserRepository {
  async findByEmail(email) {
    return User.findOne({ email: email.toLowerCase() });
  }

  async findById(id) {
    return User.findById(id);
  }

  async create(data) {
    return User.create(data);
  }

  async updateById(id, data) {
    return User.findByIdAndUpdate(id, data, { new: true });
  }

  async count() {
    return User.countDocuments();
  }
}

module.exports = UserRepository;
