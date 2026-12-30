import { createApp } from "./app";
import { connectDb } from "./config/db";
import { env } from "./config/env";

async function start(): Promise<void> {
  await connectDb();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Pixel Arena API listening on http://localhost:${env.PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start Pixel Arena API", err);
  process.exit(1);
});
