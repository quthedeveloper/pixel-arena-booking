import { connectDb, disconnectDb } from "./config/db";
import { env } from "./config/env";
import { StationModel } from "./models/Station";
import { UserModel } from "./models/User";

/**
 * Seed the first admin account (from env vars) and the gaming stations.
 * Safe to re-run: existing admin/stations are left untouched.
 *
 * Usage: npm run seed
 */
const STATIONS = [
  { name: "PS5 Station 1", category: "ps5", description: "PlayStation 5, 55\" 4K TV, 2 controllers", pricePerHour: 40, maxPlayers: 4 },
  { name: "PS5 Station 2", category: "ps5", description: "PlayStation 5, 55\" 4K TV, 2 controllers", pricePerHour: 40, maxPlayers: 4 },
  { name: "Xbox Station 1", category: "xbox", description: "Xbox Series X, 55\" 4K TV, 2 controllers", pricePerHour: 35, maxPlayers: 4 },
  { name: "PC Station 1", category: "pc", description: "Gaming PC, 165Hz monitor, mechanical keyboard", pricePerHour: 30, maxPlayers: 1 },
  { name: "PC Station 2", category: "pc", description: "Gaming PC, 165Hz monitor, mechanical keyboard", pricePerHour: 30, maxPlayers: 1 },
  { name: "VR Zone", category: "vr", description: "Meta Quest VR headset with room-scale play area", pricePerHour: 60, maxPlayers: 2 },
  { name: "Racing Rig", category: "racing", description: "Racing seat, force-feedback wheel and pedals", pricePerHour: 50, maxPlayers: 1 },
] as const;

async function seed(): Promise<void> {
  await connectDb();

  const adminEmail = env.ADMIN_EMAIL.toLowerCase();
  const existingAdmin = await UserModel.findOne({ email: adminEmail }).lean();
  if (existingAdmin) {
    console.log(`Admin already exists: ${adminEmail} (left unchanged)`);
  } else {
    await UserModel.create({
      name: env.ADMIN_NAME,
      email: adminEmail,
      passwordHash: await UserModel.hashPassword(env.ADMIN_PASSWORD),
      role: "admin",
    });
    console.log(`Admin created: ${adminEmail}`);
  }

  for (const station of STATIONS) {
    const existing = await StationModel.findOne({ name: station.name }).lean();
    if (existing) {
      console.log(`Station exists: ${station.name} (left unchanged)`);
    } else {
      await StationModel.create(station);
      console.log(`Station created: ${station.name} — GH₵${station.pricePerHour}/hr`);
    }
  }

  await disconnectDb();
  console.log("Seed complete");
}

seed().catch(async (err) => {
  console.error("Seed failed", err);
  await disconnectDb().catch(() => undefined);
  process.exit(1);
});
