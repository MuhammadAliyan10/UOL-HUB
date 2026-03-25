import { neon } from "@neondatabase/serverless";

// You will need to add DATABASE_URL to your .env.local file
const sql = neon(process.env.DATABASE_URL || "postgres://dummy");

export default sql;
