import { NextRequest, NextResponse } from "next/server";
import { fetchAndParseSchedule } from "@/lib/parser";
import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";

export async function POST(request: NextRequest) {
  // Verify authorization
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Get current day in Asia/Karachi timezone
    const now = new Date();
    const karachiTime = toZonedTime(now, "Asia/Karachi");
    const currentDay = format(karachiTime, "EEEE"); // e.g., "Monday"

    // Fetch and parse schedule
    const allEntries = await fetchAndParseSchedule();

    // Filter for today
    const todayEntries = allEntries.filter(
      (entry) => entry.day.toLowerCase() === currentDay.toLowerCase(),
    );

    if (todayEntries.length === 0) {
      return NextResponse.json({
        message: `No classes found for ${currentDay}`,
        sent: false,
      });
    }

    // Group by department for a cleaner message
    const grouped: Record<string, typeof todayEntries> = {};
    for (const entry of todayEntries) {
      if (!grouped[entry.department]) {
        grouped[entry.department] = [];
      }
      grouped[entry.department].push(entry);
    }

    // Format WhatsApp message
    let message = `📚 *Schedule for ${currentDay}*\n`;
    message += `📅 ${format(karachiTime, "dd MMM yyyy")}\n`;
    message += `━━━━━━━━━━━━━━━━━━\n\n`;

    for (const [dept, entries] of Object.entries(grouped)) {
      message += `🏛️ *${dept}*\n`;

      // Sort by time
      const sorted = entries.sort((a, b) => a.time.localeCompare(b.time));

      for (const entry of sorted) {
        message += `⏰ ${entry.time}\n`;
        message += `📖 ${entry.subject}\n`;
        message += `👨‍🏫 ${entry.teacher}\n`;
        message += `🏠 Room: ${entry.room} | ${entry.semester}${entry.section ? `-${entry.section}` : ""}\n`;
        message += `\n`;
      }
      message += `━━━━━━━━━━━━━━━━━━\n\n`;
    }

    // Send via WhatsApp Cloud API
    const whatsappToken = process.env.WHATSAPP_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_ID;
    const recipientPhone = process.env.WHATSAPP_RECIPIENT_PHONE;

    if (!whatsappToken || !phoneId || !recipientPhone) {
      return NextResponse.json({
        message: "WhatsApp credentials not configured",
        preview: message,
        sent: false,
      });
    }

    const waResponse = await fetch(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${whatsappToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: recipientPhone,
          type: "text",
          text: { body: message },
        }),
      },
    );

    const waResult = await waResponse.json();

    return NextResponse.json({
      message: `Schedule for ${currentDay} sent successfully`,
      sent: true,
      whatsappResponse: waResult,
    });
  } catch (error) {
    console.error("WhatsApp cron error:", error);
    return NextResponse.json(
      { error: "Failed to process schedule" },
      { status: 500 },
    );
  }
}
