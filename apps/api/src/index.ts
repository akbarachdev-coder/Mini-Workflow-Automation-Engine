import { buildApp } from './app.js';

async function start() {
  const { app, config } = await buildApp();

  try {
    await app.listen({ port: config.port, host: config.host });
    app.log.info(`FlowForge API listening at http://${config.host}:${config.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
