import "dotenv/config";
import { eq } from "drizzle-orm";
import { createContext } from "../server/_core/context";
import { getDb } from "../server/db";
import { operationalRecipients, shelters } from "../drizzle/schema";

const db = await getDb();
if (!db) throw new Error("DATABASE_URL is required.");
const [mainalo, testShelter] = await Promise.all([
  db.select().from(shelters).where(eq(shelters.slug, "mainalo-refuge")).limit(1).then(rows => rows[0]),
  db.select().from(shelters).where(eq(shelters.slug, "sandbox-test-refuge")).limit(1).then(rows => rows[0]),
]);
if (!mainalo || !testShelter) throw new Error("Expected sandbox shelters were not found.");
const makeContext = async (slug?: string) => createContext({ req: { headers: slug ? { "x-shelter-slug": slug } : {}, originalUrl: "/api/trpc/refuge.public.currentShelter" } as any, res: {} as any });
const [explicit, fallback] = await Promise.all([makeContext(testShelter.slug), makeContext()]);
if (explicit.shelter?.id !== testShelter.id || fallback.shelter?.id !== mainalo.id) throw new Error("Shelter context resolution or default fallback failed.");
const [mainaloRecipients, testRecipients] = await Promise.all([
  db.select().from(operationalRecipients).where(eq(operationalRecipients.shelterId, mainalo.id)),
  db.select().from(operationalRecipients).where(eq(operationalRecipients.shelterId, testShelter.id)),
]);
if (mainaloRecipients.some(row => row.shelterId !== mainalo.id) || testRecipients.some(row => row.shelterId !== testShelter.id)) throw new Error("Operational recipient isolation failed.");
console.log(JSON.stringify({ passed: true, explicitContext: explicit.shelter?.slug, defaultContext: fallback.shelter?.slug, mainaloRecipientEmails: mainaloRecipients.map(row => row.email), testRecipientEmails: testRecipients.map(row => row.email) }, null, 2));
