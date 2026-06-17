#!/usr/bin/env node
require('dotenv').config();

const config = require('../src/config');
const { connectDatabase, disconnectDatabase } = require('../src/config/database');
const User = require('../src/models/User');
const RefreshToken = require('../src/models/RefreshToken');

async function main() {
  const email = config.admin.email.toLowerCase();
  const password = config.admin.password;

  if (!email || !password) {
    console.error('Defina ADMIN_EMAIL e ADMIN_PASSWORD no .env');
    process.exit(1);
  }

  if (password.length < 6) {
    console.error('ADMIN_PASSWORD deve ter pelo menos 6 caracteres');
    process.exit(1);
  }

  await connectDatabase();

  let user = await User.findOne({ email });

  if (user) {
    user.password = password;
    user.isActive = true;
    user.role = 'admin';
    await user.save();
    await RefreshToken.deleteMany({ userId: user._id });
    console.log(`Senha do admin redefinida: ${email}`);
  } else {
    user = await User.create({
      email,
      password,
      name: 'Administrator',
      role: 'admin',
    });
    console.log(`Admin criado: ${email}`);
  }

  console.log('Use as credenciais do .env (ADMIN_EMAIL / ADMIN_PASSWORD) no login.');
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Falha ao resetar admin:', err.message);
  process.exit(1);
});
