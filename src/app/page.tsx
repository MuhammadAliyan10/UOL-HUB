"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { ScheduleEntry } from "@/lib/types";
import Link from "next/link";
import { Timer, User, MapPin } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

const DAYS_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

function getCurrentPKTDay(): string {
  const now = new Date();
  const pktOffset = 5 * 60;
  const utcOffset = now.getTimezoneOffset();
  const pktTime = new Date(now.getTime() + (utcOffset + pktOffset) * 60000);
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  return days[pktTime.getDay()];
}

function getPKTTimeMinutes(): number {
  const now = new Date();
  const pktOffset = 5 * 60;
  const utcOffset = now.getTimezoneOffset();
  const pktTime = new Date(now.getTime() + (utcOffset + pktOffset) * 60000);
  return pktTime.getHours() * 60 + pktTime.getMinutes();
}

function parseTimeRange(timeStr: string) {
  if (!timeStr || !timeStr.includes("-"))
    return { start: 0, end: 0, formattedStart: timeStr, formattedEnd: "" };
  const parts = timeStr.split("-").map((p) => p.trim());

  const parsePart = (t: string) => {
    let [h, m] = t.split(":").map(Number); // eslint-disable-line prefer-const
    if (h >= 1 && h <= 7) {
      h += 12;
    }
    return h * 60 + (m || 0);
  };

  const start = parsePart(parts[0]);
  const end = parsePart(parts[1]);

  const formatAmPm = (min: number) => {
    let h = Math.floor(min / 60);
    const m = min % 60;
    const ampm = h >= 12 && h < 24 ? "PM" : "AM";
    h = h % 12 || 12;
    const mStr = m.toString().padStart(2, "0");
    return `${h}:${mStr} ${ampm}`;
  };

  return {
    start,
    end,
    formattedStart: formatAmPm(start),
    formattedEnd: formatAmPm(end),
  };
}

function getBuildingName(room: string): string {
  const match = room.match(/\d+/);
  if (!match) return "Pharmacy Building";

  const numStr = match[0];
  const num = parseInt(numStr, 10);
  const csRooms = [201, 202, 203, 204, 205, 206, 301, 302, 303, 304, 305, 306];

  if (csRooms.includes(num)) return "Computer Science Building";
  if (numStr.startsWith("1")) return "Math Building";
  if (numStr.startsWith("4")) return "Lahore Business School";

  return "Pharmacy Building";
}

function formatCountdown(minutes: number): string {
  if (minutes <= 0) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

type ClassStatus = "active" | "past" | "future" | "none";

export default function SchedulePage() {
  const [data, setData] = useState<ScheduleEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [department, setDepartment] = useState("all");
  const [semester, setSemester] = useState("all");
  const [section, setSection] = useState("all");
  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const today = getCurrentPKTDay();
    return DAYS_ORDER.includes(today) ? today : "Monday";
  });
  const [todayDay, setTodayDay] = useState<string>(() => getCurrentPKTDay());
  const [currentMinutes, setCurrentMinutes] = useState(() =>
    getPKTTimeMinutes(),
  );

  // Load cache on mount
  useEffect(() => {
    const savedDept = localStorage.getItem("uni-department");
    const savedSem = localStorage.getItem("uni-semester");
    const savedSec = localStorage.getItem("uni-section");

    if (savedDept) setDepartment(savedDept);
    if (savedSem) setSemester(savedSem);
    if (savedSec) setSection(savedSec);
  }, []);

  // Fetch data & internal clock
  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("/api/schedule");
        if (!res.ok) throw new Error("Failed to fetch schedule");
        const entries: ScheduleEntry[] = await res.json();
        setData(entries);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    }
    fetchData();

    const interval = setInterval(() => {
      setCurrentMinutes(getPKTTimeMinutes());
      setTodayDay(getCurrentPKTDay());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Derive filter options
  const departments = useMemo(() => {
    const set = new Set(data.map((e) => e.department));
    return Array.from(set).sort();
  }, [data]);

  const semesters = useMemo(() => {
    let filtered = data;
    if (department !== "all") {
      filtered = filtered.filter((e) => e.department === department);
    }
    const set = new Set(
      filtered.map((e) => e.semester).filter((s) => s && s !== "N/A"),
    );
    return Array.from(set).sort();
  }, [data, department]);

  const sections = useMemo(() => {
    let filtered = data;
    if (department !== "all") {
      filtered = filtered.filter((e) => e.department === department);
    }
    if (semester !== "all") {
      filtered = filtered.filter((e) => e.semester === semester);
    }
    const set = new Set(filtered.map((e) => e.section).filter(Boolean));
    return Array.from(set).sort();
  }, [data, department, semester]);

  const filteredEntries = useMemo(() => {
    let result = data;
    if (selectedDay) {
      result = result.filter(
        (e) => e.day.toLowerCase() === selectedDay.toLowerCase(),
      );
    }
    if (department !== "all") {
      result = result.filter((e) => e.department === department);
    }
    if (semester !== "all") {
      result = result.filter((e) => e.semester === semester);
    }
    if (section !== "all") {
      result = result.filter((e) => e.section === section);
    }

    // Sort correctly by time blocks
    return result.sort((a, b) => {
      const { start: minA } = parseTimeRange(a.time);
      const { start: minB } = parseTimeRange(b.time);
      return minA - minB;
    });
  }, [data, selectedDay, department, semester, section]);

  const groupedByTime = useMemo(() => {
    const map = new Map<string, ScheduleEntry[]>();
    for (const entry of filteredEntries) {
      if (!map.has(entry.time)) {
        map.set(entry.time, []);
      }
      map.get(entry.time)!.push(entry);
    }
    return map;
  }, [filteredEntries]);

  const isSelectedDayToday = selectedDay === todayDay;

  // Status computation for cards
  const getClassStatus = useCallback(
    (startMins: number, endMins: number): ClassStatus => {
      if (!isSelectedDayToday || currentMinutes === -1) return "none";
      if (currentMinutes >= startMins && currentMinutes < endMins)
        return "active";
      if (currentMinutes >= endMins) return "past";
      if (currentMinutes < startMins) return "future";
      return "none";
    },
    [isSelectedDayToday, currentMinutes],
  );

  // Find ONLY the single next upcoming lecture time slot
  const nextUpcomingTimeStr = useMemo(() => {
    if (!isSelectedDayToday) return null;
    for (const [timeStr] of Array.from(groupedByTime.entries())) {
      const { start } = parseTimeRange(timeStr);
      if (currentMinutes < start) return timeStr;
    }
    return null;
  }, [groupedByTime, isSelectedDayToday, currentMinutes]);

  // Refined status: only the NEXT single class is "upcoming", rest future = "none"
  const getCardStatus = useCallback(
    (timeStr: string, startMins: number, endMins: number): ClassStatus => {
      const base = getClassStatus(startMins, endMins);
      if (base === "future") {
        return timeStr === nextUpcomingTimeStr ? "future" : "none";
      }
      return base;
    },
    [getClassStatus, nextUpcomingTimeStr],
  );

  const handleDepartmentChange = useCallback((val: string) => {
    setDepartment(val);
    setSemester("all");
    setSection("all");
    localStorage.setItem("uni-department", val);
    localStorage.setItem("uni-semester", "all");
    localStorage.setItem("uni-section", "all");
  }, []);

  const handleSemesterChange = useCallback((val: string) => {
    setSemester(val);
    setSection("all");
    localStorage.setItem("uni-semester", val);
    localStorage.setItem("uni-section", "all");
  }, []);

  const handleSectionChange = useCallback((val: string) => {
    setSection(val);
    localStorage.setItem("uni-section", val);
  }, []);

  const handleDayChange = useCallback((day: string) => {
    setSelectedDay(day);
    localStorage.setItem("uni-day", day);
  }, []);

  const clearFilters = useCallback(() => {
    setDepartment("all");
    setSemester("all");
    setSection("all");
    localStorage.removeItem("uni-department");
    localStorage.removeItem("uni-semester");
    localStorage.removeItem("uni-section");
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center p-6 space-y-6">
        <div className="w-full max-w-4xl space-y-4">
          <Skeleton className="h-16 w-full rounded-md" />
          <Skeleton className="h-32 w-full rounded-md" />
          <div className="space-y-4">
            <Skeleton className="h-24 w-full rounded-md" />
            <Skeleton className="h-24 w-full rounded-md" />
            <Skeleton className="h-24 w-full rounded-md" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <Card className="w-full max-w-md border-destructive/20 bg-destructive/5 shadow-sm">
          <CardHeader>
            <CardTitle className="text-destructive">System Error</CardTitle>
            <CardDescription className="text-destructive/80">
              We encountered a problem loading the schedule.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-medium mb-4">{error}</p>
            <Button
              onClick={() => window.location.reload()}
              variant="destructive"
              className="w-full font-bold"
            >
              Retry Connection
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isReadyToView = department !== "all" && semester !== "all";

  return (
    <div className="min-h-screen bg-background text-foreground pb-12">
      {/* App Header — ORIGINAL */}
      <header className="sticky top-0 z-50 bg-background border-b border-border shadow-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/UOL-Sargodha-White.png"
              alt="UOL Logo"
              className="h-8 w-8 object-contain dark:hidden"
            />
            <img
              src="/UOL-Sargodha-Black.png"
              alt="UOL Logo"
              className="h-8 w-8 object-contain hidden dark:block"
            />
            <h1 className="text-xl font-semibold tracking-tight">UOLHUB</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/cr">
              <Button
                variant="outline"
                size="sm"
                className="hidden sm:flex items-center gap-2 border-green-500/30 text-green-600 hover:text-green-700 hover:bg-green-50 dark:text-green-500 dark:hover:bg-green-950/30 transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                CR Portal
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="sm:hidden border-green-500/30 text-green-600 hover:text-green-700 hover:bg-green-50 dark:text-green-500 dark:hover:bg-green-950/30 transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pt-6">
        {/* Days Tab Interface — ORIGINAL */}
        <div className="mb-8">
          <div className="flex bg-muted p-1 rounded-md overflow-x-auto w-full border border-border">
            {DAYS_ORDER.map((day) => {
              const isSelected = selectedDay === day;
              const isToday = day === todayDay;
              return (
                <button
                  key={day}
                  onClick={() => handleDayChange(day)}
                  className={`
                    flex-1 flex items-center justify-center py-2 px-4 rounded-sm text-sm font-medium transition-colors whitespace-nowrap
                    ${isSelected ? "bg-background text-foreground shadow-sm border border-border/50" : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"}
                  `}
                >
                  {day}
                  {isToday && (
                    <Badge
                      variant={isSelected ? "default" : "secondary"}
                      className="ml-2 px-1.5 min-w-[32px] h-5 py-0 text-[10px]"
                    >
                      TODAY
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Global Filters — ORIGINAL */}
        <Card className="mb-8 shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>Filter Schedule</CardTitle>
                <CardDescription>
                  Select your details to view your timetable
                </CardDescription>
              </div>
              {(department !== "all" ||
                semester !== "all" ||
                section !== "all") && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="text-muted-foreground"
                >
                  Reset
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  Department
                </label>
                <Select
                  value={department}
                  onValueChange={(val) => val && handleDepartmentChange(val)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Show All Departments</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  Semester
                </label>
                <Select
                  value={semester}
                  onValueChange={(val) => val && handleSemesterChange(val)}
                  disabled={department === "all"}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Semester" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Select Semester...</SelectItem>
                    {semesters.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none">
                  Section{" "}
                  <span className="text-muted-foreground font-normal">
                    (Optional)
                  </span>
                </label>
                <Select
                  value={section}
                  onValueChange={(val) => val && handleSectionChange(val)}
                  disabled={department === "all" || semester === "all"}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select Section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sections</SelectItem>
                    {sections.map((s) => (
                      <SelectItem key={s} value={s}>
                        Section {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Schedule View — ORIGINAL structure */}
        {!isReadyToView ? (
          <Card className="bg-muted/50 border-dashed shadow-none">
            <CardContent className="flex flex-col items-center justify-center p-12 text-center">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex flex-col items-center justify-center mb-4 text-primary">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" x2="12" y1="15" y2="3" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold mb-2">Awaiting Selection</h3>
              <p className="text-muted-foreground max-w-sm">
                Please select a Department and Semester from the filters above
                to populate the schedule for {selectedDay}.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-6 border-b border-border pb-4">
              <h2 className="text-2xl font-semibold tracking-tight">
                {selectedDay} Schedule
              </h2>
              <Badge
                variant="outline"
                className="text-sm font-normal py-1 shadow-sm"
              >
                {filteredEntries.length} class
                {filteredEntries.length !== 1 ? "es" : ""} found
              </Badge>
            </div>

            {filteredEntries.length === 0 ? (
              <Card className="bg-muted/30 shadow-none border-border">
                <CardContent className="flex flex-col items-center justify-center p-12 text-center">
                  <div className="h-12 w-12 rounded-full bg-muted flex flex-col items-center justify-center mb-4 text-muted-foreground border border-border">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                      <line x1="12" x2="12" y1="9" y2="13" />
                      <line x1="12" x2="12.01" y1="17" y2="17" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold mb-2">
                    No Scheduled Classes
                  </h3>
                  <p className="text-muted-foreground">
                    There are no classes scheduled for your selected filters on{" "}
                    {selectedDay}.
                  </p>
                </CardContent>
              </Card>
            ) : (
              /* ====== LECTURE CARDS WITH TIMELINE ====== */
              <div className="relative">
                {Array.from(groupedByTime.entries()).map(
                  ([timeStr, entries], groupIdx, allGroups) => {
                    const { start, end, formattedStart, formattedEnd } =
                      parseTimeRange(timeStr);
                    const status = getCardStatus(timeStr, start, end);
                    const isNextUp = timeStr === nextUpcomingTimeStr;
                    const minutesLeft = isNextUp ? start - currentMinutes : 0;
                    const isLast = groupIdx === allGroups.length - 1;

                    return (
                      <div key={timeStr} className="relative flex gap-4">
                        {/* Timeline column */}
                        <div className="flex flex-col items-center w-3 shrink-0">
                          {/* Dot */}
                          <div
                            className={`w-3 h-3 rounded-full mt-1 shrink-0 border-2 border-background ring-1 ${
                              status === "past"
                                ? "bg-muted-foreground/40 ring-muted-foreground/20"
                                : status === "active"
                                  ? "bg-green-500 ring-green-500/30"
                                  : status === "future"
                                    ? "bg-amber-500 ring-amber-500/30"
                                    : "bg-border ring-border/50"
                            }`}
                          />
                          {/* Line */}
                          {!isLast && (
                            <div className="flex-1 w-px bg-border/60 mt-1" />
                          )}
                        </div>

                        {/* Content column */}
                        <div className="flex-1 pb-6 min-w-0">
                          {/* Time label — OUTSIDE above the box */}
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-sm font-semibold tabular-nums text-muted-foreground">
                              {formattedStart} — {formattedEnd}
                            </span>

                            {/* Countdown — only on next upcoming */}
                            {isNextUp && minutesLeft > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 px-2 py-0.5 rounded-full tabular-nums">
                                <Timer className="w-3 h-3" />
                                {formatCountdown(minutesLeft)}
                              </span>
                            )}
                            {status === "active" && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20 px-2 py-0.5 rounded-full">
                                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                Live
                              </span>
                            )}
                          </div>

                          {/* Card(s) for this time block */}
                          <div className="space-y-2">
                            {entries.map((entry, idx) => {
                              let cardBorder = "border-border";
                              let cardBg = "bg-card";
                              let opacity = "";

                              if (status === "past") {
                                cardBorder =
                                  "border-red-400/40 dark:border-red-500/30";
                                cardBg = "bg-red-50/40 dark:bg-red-950/10";
                                opacity = "opacity-70";
                              } else if (status === "active") {
                                cardBorder =
                                  "border-green-500/40 dark:border-green-500/30";
                                cardBg = "bg-green-50/40 dark:bg-green-950/10";
                              } else if (status === "future") {
                                cardBorder =
                                  "border-amber-500/40 dark:border-amber-500/30";
                                cardBg = "bg-amber-50/40 dark:bg-amber-950/10";
                              }

                              return (
                                <Card
                                  key={`${entry.time}-${entry.room}-${idx}`}
                                  className={`${cardBorder} ${cardBg} ${opacity} shadow-sm`}
                                >
                                  <CardContent className="p-4 sm:p-5">
                                    {/* Subject */}
                                    <h3 className="text-base sm:text-lg font-semibold leading-tight text-foreground mb-1.5">
                                      {entry.subject}
                                    </h3>

                                    {/* Teacher */}
                                    <div className="flex items-center text-sm text-muted-foreground font-medium mb-3">
                                      <User className="w-4 h-4 mr-1.5 opacity-60 shrink-0" />
                                      <span>{entry.teacher}</span>
                                    </div>

                                    {/* Meta row */}
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                      <div className="flex flex-wrap gap-1.5">
                                        {department === "all" && (
                                          <Badge
                                            variant="secondary"
                                            className="rounded-sm font-semibold text-[10px] uppercase tracking-wider"
                                          >
                                            {entry.department}
                                          </Badge>
                                        )}
                                        {entry.semester &&
                                          entry.semester !== "N/A" && (
                                            <Badge
                                              variant="outline"
                                              className="rounded-sm font-semibold text-[10px] uppercase tracking-wider border-border"
                                            >
                                              SEM {entry.semester}{" "}
                                              {entry.section
                                                ? `· SEC ${entry.section}`
                                                : ""}
                                            </Badge>
                                          )}
                                      </div>

                                      <Badge
                                        variant="secondary"
                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold shadow-none rounded-md bg-primary/5 text-primary self-start sm:self-auto"
                                      >
                                        <MapPin className="w-3.5 h-3.5" />
                                        {entry.room} —{" "}
                                        {getBuildingName(entry.room).replace(
                                          " Building",
                                          "",
                                        )}
                                      </Badge>
                                    </div>
                                  </CardContent>
                                </Card>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  },
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
