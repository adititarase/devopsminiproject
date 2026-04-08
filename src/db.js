const { MongoClient } = require('mongodb');

let client;
let connectPromise;

function getUri() {
  return process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/devops_db';
}

function getDatabaseName() {
  return process.env.MONGO_DB_NAME || 'devops_db';
}

function getClient() {
  if (!client) {
    client = new MongoClient(getUri(), {
      maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE || 20),
      minPoolSize: Number(process.env.MONGO_MIN_POOL_SIZE || 0),
      serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || 3000),
      connectTimeoutMS: Number(process.env.MONGO_CONNECT_TIMEOUT_MS || 5000),
      socketTimeoutMS: Number(process.env.MONGO_SOCKET_TIMEOUT_MS || 20000)
    });
  }

  return client;
}

async function ensureConnected() {
  if (!connectPromise) {
    connectPromise = getClient().connect().catch((error) => {
      connectPromise = null;
      throw error;
    });
  }

  await connectPromise;
  return getClient();
}

async function getDb() {
  const connectedClient = await ensureConnected();
  return connectedClient.db(getDatabaseName());
}

async function checkConnection() {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });

    return {
      connected: true,
      driver: 'mongodb',
      database: getDatabaseName(),
      uri: getUri(),
      message: 'MongoDB connection is active.',
      checkedAt: new Date().toISOString()
    };
  } catch (error) {
    return {
      connected: false,
      driver: 'mongodb',
      database: getDatabaseName(),
      uri: getUri(),
      message: `MongoDB connection failed: ${error.code || error.message}`,
      checkedAt: new Date().toISOString()
    };
  }
}

async function closeClient() {
  if (!client) return;

  await client.close();
  client = null;
  connectPromise = null;
}

module.exports = {
  checkConnection,
  getClient,
  getDb,
  closeClient
};