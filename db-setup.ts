import { neon } from "@neondatabase/serverless";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

const sql = neon(process.env.DATABASE_URL!);

async function setup() {
  console.log("Creating table...");
  await sql`
    CREATE TABLE IF NOT EXISTS cr_configurations (
      id SERIAL PRIMARY KEY,
      department TEXT NOT NULL,
      semester TEXT NOT NULL,
      section TEXT NOT NULL,
      whatsapp_group TEXT NOT NULL,
      email TEXT NOT NULL,
      send_time TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `;
  console.log("Table created successfully!");
}

setup().catch(console.error);
