import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../database/database.js';
import { config } from '../config/env.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const findUserByEmail = db.prepare('SELECT * FROM users WHERE email = ?');

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

function issueToken(user) {
  return jwt.sign(publicUser(user), config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

export async function register(req, res) {
  const { name, email, password } = req.body || {};
  const normalizedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (normalizedName.length < 2 || normalizedName.length > 80) {
    return res.status(400).json({ error: 'Name must be between 2 and 80 characters.' });
  }
  if (!emailPattern.test(normalizedEmail) || normalizedEmail.length > 254) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (
    typeof password !== 'string'
    || password.length < 8
    || password.length > 128
    || Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({ error: 'Password must be at least 8 characters and no more than 72 bytes.' });
  }
  if (findUserByEmail.get(normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  let result;
  try {
    result = db.prepare(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)'
    ).run(normalizedName, normalizedEmail, passwordHash);
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    throw error;
  }
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json({ user, token: issueToken(user) });
}

export async function login(req, res) {
  const { email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (
    !emailPattern.test(normalizedEmail)
    || typeof password !== 'string'
    || !password
    || password.length > 128
  ) {
    return res.status(400).json({ error: 'Enter a valid email address and password.' });
  }
  const user = findUserByEmail.get(normalizedEmail);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  return res.json({ user: publicUser(user), token: issueToken(user) });
}
