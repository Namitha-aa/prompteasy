import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const DB_FILE = path.join(process.cwd(), 'mock_db.json');

// Helper to read/write JSON file database
function loadMockData() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], prompts: [] }, null, 2));
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (err) {
    return { users: [], prompts: [] };
  }
}

function saveMockData(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

let isMockMode = false;

// Mock Model Emulator
class MockModel {
  constructor(collectionName) {
    this.collectionName = collectionName;
  }

  async find(query = {}) {
    const data = loadMockData()[this.collectionName] || [];
    return data.filter(item => {
      for (let key in query) {
        if (query[key] !== undefined) {
          if (String(item[key]) !== String(query[key])) {
            return false;
          }
        }
      }
      return true;
    });
  }

  async findOne(query = {}) {
    const results = await this.find(query);
    return results[0] || null;
  }

  async findById(id) {
    return this.findOne({ _id: id });
  }

  async create(doc) {
    const data = loadMockData();
    const newDoc = {
      _id: doc._id || Math.random().toString(36).substring(2, 9) + Date.now().toString(36),
      createdAt: new Date().toISOString(),
      ...doc
    };
    data[this.collectionName].push(newDoc);
    saveMockData(data);
    return newDoc;
  }

  async findByIdAndDelete(id) {
    const data = loadMockData();
    const index = data[this.collectionName].findIndex(item => String(item._id) === String(id));
    if (index !== -1) {
      const deleted = data[this.collectionName].splice(index, 1)[0];
      saveMockData(data);
      return deleted;
    }
    return null;
  }
}

const MockUser = new MockModel('users');
const MockPrompt = new MockModel('prompts');

// Define Mongoose schemas
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String },
  provider: { type: String, enum: ['local', 'google'], default: 'local' },
  providerId: { type: String },
  createdAt: { type: Date, default: Date.now }
});

const promptSchema = new mongoose.Schema({
  userId: { type: String, required: true }, // Store as string for easier compatibility with mock
  originalPrompt: { type: String, required: true },
  simplifiedPrompt: { type: String, required: true },
  targetModel: { type: String, default: 'General' },
  temperature: { type: Number, default: 0.2 },
  createdAt: { type: Date, default: Date.now }
});

let UserExport = MockUser;
let PromptExport = MockPrompt;

export async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/prompteasy';
  try {
    console.log('Attempting to connect to MongoDB at:', mongoUri);
    // 2 second timeout
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 2000
    });
    console.log('MongoDB connected successfully!');
    isMockMode = false;
    UserExport = mongoose.model('User', userSchema);
    PromptExport = mongoose.model('Prompt', promptSchema);
  } catch (error) {
    console.warn('MongoDB connection failed. Falling back to persistent JSON-file Mock DB.');
    console.warn(`Details: ${error.message}`);
    isMockMode = true;
    UserExport = MockUser;
    PromptExport = MockPrompt;
  }
}

// Export getters to dynamically evaluate reference
export const User = {
  find: (q) => UserExport.find(q),
  findOne: (q) => UserExport.findOne(q),
  findById: (id) => UserExport.findById(id),
  create: (doc) => UserExport.create(doc)
};

export const Prompt = {
  find: (q) => PromptExport.find(q),
  findOne: (q) => PromptExport.findOne(q),
  findById: (id) => PromptExport.findById(id),
  create: (doc) => PromptExport.create(doc),
  findByIdAndDelete: (id) => PromptExport.findByIdAndDelete(id)
};

export function getDbStatus() {
  return isMockMode ? 'Mock (JSON File)' : 'MongoDB (Connected)';
}
