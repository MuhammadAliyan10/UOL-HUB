import Papa from "papaparse";
import { ScheduleEntry } from "./types";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const TIME_SLOTS = [
  "08:30-09:30",
  "09:30-10:30",
  "10:30-11:30",
  "11:30-12:30",
  "12:30-01:30",
  "01:30-02:30",
  "02:30-03:30",
];

/**
 * Detects if a row is a Day+Department header row.
 * Examples:
 *   "PHARM-D Monday"
 *   "DEPARTMENT OF MANAGEMENT SCIENCES -Monday"
 *   "CS & IT - Monday"
 *   "ZOOLOGY - Monday"
 *   "ENGLISH -Monday"
 *   "CHEMISTRY- Monday"
 *   "DPT -Monday"
 */
function detectDayAndDepartment(
  row: string[],
): { day: string; department: string } | null {
  // Join all non-empty cells — sometimes the header is only in the first column
  const combined = row
    .map((c) => c.trim())
    .filter(Boolean)
    .join(" ");

  if (!combined) return null;

  for (const day of DAYS) {
    // Match day name (case insensitive) at or near the end, possibly preceded by punctuation/spaces
    const regex = new RegExp(`[\\s\\-]*${day}\\s*$`, "i");
    if (regex.test(combined)) {
      let dept = combined.replace(regex, "").trim();
      // Clean up department name
      dept = dept.replace(/^DEPARTMENT\s+OF\s+/i, "").trim();
      dept = dept.replace(/[\-\s]+$/, "").trim();
      if (dept) {
        return { day, department: normalizeDepartment(dept) };
      }
    }
  }
  return null;
}

function normalizeDepartment(raw: string): string {
  let d = raw.toUpperCase().trim();
  // Standardize variations
  d = d.replace(/^DEPARTMENT\s+OF\s+/i, "");
  d = d.replace(/[\-\s]+$/, "");
  d = d.replace(/\s+/g, " ");
  return d;
}

/**
 * Detects if a row is a Time-Slot header row.
 */
function isTimeSlotHeader(row: string[]): boolean {
  const first = (row[0] || "").toLowerCase();
  if (first.includes("room") || first.includes("lab")) {
    // Check if subsequent cells look like time ranges
    const timePattern = /\d{2}:\d{2}\s*-\s*\d{2}:\d{2}/;
    const timeMatches = row.slice(1).filter((c) => timePattern.test(c));
    return timeMatches.length >= 3;
  }
  return false;
}

/**
 * Parses a cell that may contain subject, code, semester/section, teacher.
 * Cells can be multi-line or single-line with varied formatting.
 *
 * Common patterns:
 *   "Organic Chemistry II\nPharmD II-A Manal naseem"
 *   "Data Structures - LAB\nBSCS-4A\nMr. Waqas Haider (18437)"
 *   "Philosophy, Logic, and Ethics,SS11206, BBA-IV/BSDM-III, Dr Asif Nawaz(22046)"
 *   "Dosage Form Science  PHARM 415 PharmD IV B  Dr. Rabia Iqbal"
 */
function parseCell(cell: string): {
  subject: string;
  semester: string;
  section: string;
  teacher: string;
} | null {
  if (!cell || !cell.trim()) return null;

  const cleaned = cell.trim();
  if (
    /^(reserved|used by|dms reserved|math reserved|cs reserved|zoology reserved|cs & math reserved|it reserved)/i.test(
      cleaned,
    )
  ) {
    return null;
  }

  // Split by newlines first
  const lines = cleaned
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let subject = "";
  let semester = "";
  let section = "";
  let teacher = "";

  // Patterns for semester/section detection: "BSCS-4A", "PharmD II-A", "BS 6", "BBA-VII", "DPT-VI", "RIT-III"
  const semSecPattern =
    /\b(BSCS|BSSE|BSAI|BSAF|BSFT|BBA|BSDM|BS|PharmD|DPT|RIT|MLT|HND|BSMTS|BSMDS|BSHND)\s*[-]?\s*(\d+|[IVX]+)\s*[-]?\s*([A-Z](?:\b|$))?/i;

  // Teacher detection: "Mr.", "Ms.", "Dr.", "Miss", "Mrs." followed by a name
  const teacherPattern =
    /(?:Mr\.?|Ms\.?|Dr\.?|Miss\.?|Mrs\.?|Muhammad|Hafiza\.?)\s+[A-Z][a-zA-Z\s.''-]+/;

  if (lines.length >= 2) {
    // Multi-line cell: Typically line 0 = subject (+code), line 1+ = semester/teacher
    subject = lines[0];

    const restText = lines.slice(1).join(" ");

    // Extract semester/section
    const semMatch = restText.match(semSecPattern);
    if (semMatch) {
      const program = semMatch[1].toUpperCase();
      const num = semMatch[2];
      const sec = semMatch[3] || "";
      semester = `${program}-${num}`;
      section = sec.toUpperCase();
    }

    // Extract teacher
    const teachMatch = restText.match(teacherPattern);
    if (teachMatch) {
      teacher = teachMatch[0].replace(/\s*\(\d+\)\s*$/, "").trim();
    }

    // If subject line also contains semester info (e.g. "Organic Chemistry II\nPharmD II-A Manal naseem")
    if (!semester) {
      const subjSemMatch = restText.match(semSecPattern);
      if (subjSemMatch) {
        semester = `${subjSemMatch[1].toUpperCase()}-${subjSemMatch[2]}`;
        section = (subjSemMatch[3] || "").toUpperCase();
      }
    }
  } else {
    // Single line cell — everything is on one line
    // Could be comma-separated (DMS format):
    //   "Philosophy, Logic, and Ethics,SS11206, BBA-IV/BSDM-III, Dr Asif Nawaz(22046)"
    // Or space-separated (Pharm format):
    //   "Dosage Form Science  PHARM 415 PharmD IV B  Dr. Rabia Iqbal"

    const text = lines[0];

    // Extract semester/section
    const semMatch = text.match(semSecPattern);
    if (semMatch) {
      const program = semMatch[1].toUpperCase();
      const num = semMatch[2];
      const sec = semMatch[3] || "";
      semester = `${program}-${num}`;
      section = sec.toUpperCase();
    }

    // Extract teacher
    const teachMatch = text.match(teacherPattern);
    if (teachMatch) {
      teacher = teachMatch[0].replace(/\s*\(\d+\)\s*$/, "").trim();
    }

    // Subject = text before the semester match, cleaned up
    if (semMatch && semMatch.index !== undefined) {
      subject = text.substring(0, semMatch.index).trim();
    } else if (teachMatch && teachMatch.index !== undefined) {
      subject = text.substring(0, teachMatch.index).trim();
    } else {
      subject = text;
    }
  }

  // Clean up subject
  subject = subject
    .replace(/\s*\(G\)\s*$/i, "")
    .replace(/\s*Room\s*#?\s*\d+.*/i, "")
    .replace(/\s{2,}/g, " ")
    .replace(/,\s*$/, "")
    .trim();

  // Clean teacher name
  teacher = teacher
    .replace(/\s*\(\d+\)\s*/, "")
    .replace(/\s*Room\s*#?\s*\d+.*/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!subject && !semester && !teacher) return null;

  return { subject: subject || "Unknown", semester, section, teacher };
}

/**
 * Extract room name from the first cell of a row.
 */
function extractRoom(cell: string): string | null {
  if (!cell || !cell.trim()) return null;
  const cleaned = cell.trim().replace(/\n/g, " ").replace(/\s+/g, " ");

  // Skip if it looks like a day/department header or time header
  if (/monday|tuesday|wednesday|thursday|friday|saturday|sunday/i.test(cleaned))
    return null;
  if (/^room\s*\/\s*labs/i.test(cleaned)) return null;

  // Typical room patterns: "506 (S.C:50) B-GF-006", "112(Lab)", "Hospital H-P-312"
  // Just check if the cell starts with something that looks like a room identifier
  if (/^[\d]{2,4}|^Hospital|^Lab/i.test(cleaned)) {
    // Extract just the room number/name part
    const match = cleaned.match(
      /^([\d]{2,4}(?:\s*(?:Lab|\/\d+(?:\(Lab\))?)?)?)/i,
    );
    if (match) {
      return match[1].trim();
    }
    return cleaned.split("(")[0].trim();
  }

  return null;
}

export async function parseScheduleCSV(
  csvText: string,
): Promise<ScheduleEntry[]> {
  return new Promise((resolve, reject) => {
    Papa.parse(csvText, {
      complete: (results) => {
        const rows = results.data as string[][];
        const entries: ScheduleEntry[] = [];

        let currentDay = "";
        let currentDepartment = "";
        let currentTimeSlots = [...TIME_SLOTS];

        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          if (!row || row.length === 0) continue;

          // Check for day+department header
          const dayDept = detectDayAndDepartment(row);
          if (dayDept) {
            currentDay = dayDept.day;
            currentDepartment = dayDept.department;
            continue;
          }

          // Check for time-slot header row
          if (isTimeSlotHeader(row)) {
            // Extract actual time slots from the header
            const detectedSlots = row
              .slice(1)
              .map((c) => c.trim())
              .filter(Boolean);
            if (detectedSlots.length > 0) {
              currentTimeSlots = detectedSlots;
            }
            continue;
          }

          // Skip if we don't have a day/department yet
          if (!currentDay || !currentDepartment) continue;

          // Try to parse as a room data row
          const room = extractRoom(row[0]);
          if (room) {
            // Each subsequent column maps to a time slot
            for (
              let j = 1;
              j < row.length && j - 1 < currentTimeSlots.length;
              j++
            ) {
              const cellText = row[j];
              const parsed = parseCell(cellText);
              if (parsed) {
                entries.push({
                  day: currentDay,
                  department: currentDepartment,
                  semester: parsed.semester || "N/A",
                  section: parsed.section || "",
                  room,
                  time: currentTimeSlots[j - 1] || `Slot ${j}`,
                  subject: parsed.subject,
                  teacher: parsed.teacher || "TBA",
                });
              }
            }
          } else {
            // Some rows don't start with a room (overflow rows) — but still contain data
            // These rows have an empty first cell and data in subsequent cells
            const firstCellEmpty = !row[0] || !row[0].trim();
            if (firstCellEmpty) {
              for (
                let j = 1;
                j < row.length && j - 1 < currentTimeSlots.length;
                j++
              ) {
                const cellText = row[j];
                const parsed = parseCell(cellText);
                if (parsed) {
                  // Try to extract room from the cell text itself
                  const roomMatch = cellText.match(/Room\s*#?\s*(\d+)/i);
                  const inferredRoom = roomMatch ? roomMatch[1] : "See Note";

                  entries.push({
                    day: currentDay,
                    department: currentDepartment,
                    semester: parsed.semester || "N/A",
                    section: parsed.section || "",
                    room: inferredRoom,
                    time: currentTimeSlots[j - 1] || `Slot ${j}`,
                    subject: parsed.subject,
                    teacher: parsed.teacher || "TBA",
                  });
                }
              }
            }
          }
        }

        resolve(entries);
      },
      error: (err: Error) => {
        reject(err);
      },
    });
  });
}

export async function fetchAndParseSchedule(): Promise<ScheduleEntry[]> {
  const envUrl = process.env.GOOGLE_SHEET_CSV_URL;
  let baseUrl =
    "https://docs.google.com/spreadsheets/d/1gyNTlv7WmWaoz3wW-782Z5_Eyl-hzRdwK1Qj1IihezQ/export?format=csv";

  // Use the env url if provided, strip any existing gid
  if (envUrl && envUrl.includes("google.com")) {
    baseUrl = envUrl.split("&gid=")[0];
  }

  // The unique GIDs for each day's tab in the provided spreadsheet
  const gids = [
    "0", // Monday
    "122508023", // Tuesday
    "798993708", // Wednesday
    "1947676850", // Thursday
    "251938661", // Friday
    "75341995", // Saturday
    "1347009875", // Sunday
  ];

  const allEntries: ScheduleEntry[] = [];

  for (const gid of gids) {
    const fetchUrl = `${baseUrl}&gid=${gid}`;
    const response = await fetch(fetchUrl, { next: { revalidate: 3600 } });
    if (response.ok) {
      const csvText = await response.text();
      const entries = await parseScheduleCSV(csvText);
      allEntries.push(...entries);
    }
  }

  return allEntries;
}
