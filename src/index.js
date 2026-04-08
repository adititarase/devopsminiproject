const { createApp } = require('./app');
const { checkConnection } = require('./db');

const PORT = process.env.PORT || 3000;
const app = createApp();

app.listen(PORT, async () => {
  console.log(`Server listening on port ${PORT}`);

  const dbStatus = await checkConnection();
  if (dbStatus.connected) {
    console.log(`MongoDB connected: ${dbStatus.database}`);
  } else {
    console.warn(dbStatus.message);
  }
});
