import { NextRequest, NextResponse } from "next/server";
import sql from "@/lib/db";
import { z } from "zod";

const registerSchema = z.object({
  department: z.string().min(1, "Department is required"),
  semester: z.string().min(1, "Semester is required"),
  section: z.string(), // "all" represents all sections
  recipient: z.string().min(4, "WhatsApp contact/group ID is required"),
  email: z.string().email("Invalid email").endsWith("@student.uol.edu.pk", {
    message: "Must use your official @student.uol.edu.pk email",
  }),
  sendTime: z.string().min(1, "Send time is required"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const { department, semester, section, recipient, email, sendTime } =
      parsed.data;

    // Insert or Update the configuration
    await sql`
      INSERT INTO cr_configurations
      (department, semester, section, whatsapp_group, email, send_time)
      VALUES (${department}, ${semester}, ${section}, ${recipient}, ${email}, ${sendTime})
    `;

    return NextResponse.json({
      success: true,
      message: "CR Configuration saved successfully.",
    });
  } catch (error: unknown) {
    console.error("DB Error:", error);
    return NextResponse.json(
      {
        error:
          "Failed to save configuration to database. Ensure DATABASE_URL is correct.",
      },
      { status: 500 },
    );
  }
}
