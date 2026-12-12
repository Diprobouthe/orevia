import { and, eq, gt, lt, ne } from "drizzle-orm";
import { getDb } from "./db";
import { bookings, foodOrderItems, foodOrders, ingredients, menuItemRecipes, menuItems, recipeIngredients } from "../drizzle/schema";

export type ProcurementIngredientLine = { ingredientId: number; nameEl: string; nameEn: string | null; unit: string; totalMilli: number; displayQuantity: string };
export type ProcurementReport = { shelterId: number; fromDate: string; toDate: string; daysAhead: number; occupancy: Array<{ date: string; guests: number }>; food: Array<{ date: string; menuItemId: number; nameEl: string; nameEn: string; portions: number }>; ingredients: ProcurementIngredientLine[]; unconfiguredMenuItems: Array<{ nameEl: string; nameEn: string; portions: number }> };

const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (date: string, days: number) => { const value = new Date(`${date}T00:00:00.000Z`); value.setUTCDate(value.getUTCDate() + days); return isoDate(value); };
const decimalToMilli = (value: string | number) => { const [whole, fraction = ""] = String(value).split("."); return Number(whole) * 1000 + Number((fraction + "000").slice(0, 3)); };
const human = (value: number) => new Intl.NumberFormat("el-GR", { maximumFractionDigits: 3 }).format(value);
export const displayIngredientQuantity = (totalMilli: number, unit: string) => {
  if (unit === "g" && totalMilli >= 1_000_000) return `${human(totalMilli / 1_000_000)} kg`;
  if (unit === "ml" && totalMilli >= 1_000_000) return `${human(totalMilli / 1_000_000)} l`;
  return `${human(totalMilli / 1000)} ${unit}`;
};

export async function buildProcurementReport(input: { shelterId: number; fromDate?: string; daysAhead?: number }): Promise<ProcurementReport> {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const fromDate = input.fromDate ?? isoDate(new Date());
  const daysAhead = Math.max(0, Math.min(input.daysAhead ?? 4, 30));
  const toDate = addDays(fromDate, daysAhead);
  const afterWindow = addDays(toDate, 1);
  const [activeBookings, orderedItems, recipeRows] = await Promise.all([
    db.select().from(bookings).where(and(eq(bookings.shelterId, input.shelterId), eq(bookings.status, "confirmed"), lt(bookings.arrivalDate, afterWindow), gt(bookings.departureDate, fromDate))),
    db.select({ serviceDate: foodOrders.serviceDate, orderStatus: foodOrders.status, menuItemId: menuItems.id, nameEl: menuItems.nameEl, nameEn: menuItems.nameEn, quantity: foodOrderItems.quantity }).from(foodOrders).innerJoin(foodOrderItems, eq(foodOrderItems.foodOrderId, foodOrders.id)).innerJoin(menuItems, eq(foodOrderItems.menuItemId, menuItems.id)).where(and(eq(foodOrders.shelterId, input.shelterId), gt(foodOrders.serviceDate, addDays(fromDate, -1)), lt(foodOrders.serviceDate, afterWindow), ne(foodOrders.status, "cancelled"))),
    db.select({ menuItemId: menuItemRecipes.menuItemId, ingredientId: ingredients.id, nameEl: ingredients.nameEl, nameEn: ingredients.nameEn, unit: ingredients.unit, quantityPerServing: recipeIngredients.quantityPerServing }).from(menuItemRecipes).innerJoin(recipeIngredients, eq(recipeIngredients.recipeId, menuItemRecipes.id)).innerJoin(ingredients, eq(recipeIngredients.ingredientId, ingredients.id)).where(and(eq(menuItemRecipes.shelterId, input.shelterId), eq(menuItemRecipes.active, true), eq(ingredients.active, true))),
  ]);
  const dates = Array.from({ length: daysAhead + 1 }, (_, index) => addDays(fromDate, index));
  const occupancy = dates.map(date => ({ date, guests: activeBookings.filter(booking => booking.arrivalDate <= date && booking.departureDate > date).reduce((total, booking) => total + Math.max(booking.adults + booking.children, booking.beds + booking.sofas + booking.tents), 0) }));
  const foodByDateAndItem = new Map<string, { date: string; menuItemId: number; nameEl: string; nameEn: string; portions: number }>();
  for (const item of orderedItems) { const key = `${item.serviceDate}:${item.menuItemId}`; const current = foodByDateAndItem.get(key) ?? { date: item.serviceDate, menuItemId: item.menuItemId, nameEl: item.nameEl, nameEn: item.nameEn, portions: 0 }; current.portions += item.quantity; foodByDateAndItem.set(key, current); }
  const food = Array.from(foodByDateAndItem.values()).sort((a, b) => a.date.localeCompare(b.date) || a.nameEl.localeCompare(b.nameEl));
  const recipes = new Map<number, typeof recipeRows>();
  for (const row of recipeRows) recipes.set(row.menuItemId, [...(recipes.get(row.menuItemId) ?? []), row]);
  const totals = new Map<number, { ingredientId: number; nameEl: string; nameEn: string | null; unit: string; totalMilli: number }>();
  const unconfiguredMenuItems: ProcurementReport["unconfiguredMenuItems"] = [];
  for (const item of food) { const recipe = recipes.get(item.menuItemId); if (!recipe?.length) { unconfiguredMenuItems.push({ nameEl: item.nameEl, nameEn: item.nameEn, portions: item.portions }); continue; } for (const row of recipe) { const current = totals.get(row.ingredientId) ?? { ingredientId: row.ingredientId, nameEl: row.nameEl, nameEn: row.nameEn, unit: row.unit, totalMilli: 0 }; current.totalMilli += decimalToMilli(row.quantityPerServing) * item.portions; totals.set(row.ingredientId, current); } }
  const ingredientsTotal = Array.from(totals.values()).map(line => ({ ...line, displayQuantity: displayIngredientQuantity(line.totalMilli, line.unit) })).sort((a, b) => a.nameEl.localeCompare(b.nameEl));
  return { shelterId: input.shelterId, fromDate, toDate, daysAhead, occupancy, food, ingredients: ingredientsTotal, unconfiguredMenuItems };
}

export function formatProcurementEmail(report: ProcurementReport, shelterName: string) {
  const lines = [`${shelterName} — Απαιτήσεις προμηθειών / Procurement report`, `Περίοδος / Period: ${report.fromDate} έως ${report.toDate}`, "", "Διαμονή / Occupancy:", ...report.occupancy.map(day => `• ${day.date}: ${day.guests} άτομα / guests`), "", "Μερίδες φαγητού / Food portions:", ...(report.food.length ? report.food.map(item => `• ${item.date}: ${item.nameEl} / ${item.nameEn} — ${item.portions}`) : ["• Δεν υπάρχουν παραγγελίες / No food orders"]), "", "Συγκεντρωτικές προμήθειες / Aggregated ingredients:", ...(report.ingredients.length ? report.ingredients.map(item => `• ${item.nameEl}${item.nameEn ? ` / ${item.nameEn}` : ""}: ${item.displayQuantity}`) : ["• Δεν υπάρχουν συνταγές με παραγγελίες / No configured recipes with orders"]), ...(report.unconfiguredMenuItems.length ? ["", "Προϊόντα χωρίς συνταγή / Menu items without a recipe:", ...report.unconfiguredMenuItems.map(item => `• ${item.nameEl} / ${item.nameEn}: ${item.portions}`)] : [])];
  return lines.join("\n");
}
