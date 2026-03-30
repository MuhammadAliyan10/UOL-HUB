"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { ScheduleEntry } from "@/lib/types";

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
              src="/icons/icon-192x192.png"
              alt="UOLHUB Logo"
              className="h-8 w-8 rounded-md object-contain"
            />
            <h1 className="text-xl font-semibold tracking-tight">UOLHUB</h1>
          </div>
          <div className="flex items-center gap-3">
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
                            className={`w-[14px] h-[14px] rounded-full mt-1 shrink-0 border-[2.5px] bg-background ${
                              status === "past"
                                ? "border-muted-foreground/30"
                                : status === "active"
                                  ? "border-green-500 bg-green-500"
                                  : status === "future"
                                    ? "border-orange-500 bg-orange-500"
                                    : "border-border"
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
                              <Badge
                                variant="default"
                                className="text-white border-orange-500 bg-orange-500 hover:bg-orange-600 gap-1 rounded-[6px] tabular-nums px-2 py-0.5 border font-semibold shadow-none"
                              >
                                <Timer className="w-3.5 h-3.5" />
                                {formatCountdown(minutesLeft)}
                              </Badge>
                            )}
                            {status === "active" && (
                              <Badge
                                variant="default"
                                className="text-white border-green-500 bg-green-500 hover:bg-green-600 gap-1.5 rounded-[6px] px-2 py-0.5 border font-medium shadow-none"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-bounce mt-0.5" />
                                Live
                              </Badge>
                            )}
                            {status === "past" && (
                              <Badge
                                variant="default"
                                className="text-white border-red-500 bg-red-500 hover:bg-red-600 gap-1.5 rounded-[6px] px-2 py-0.5 border font-medium uppercase tracking-tight shadow-none opacity-90"
                              >
                                Completed
                              </Badge>
                            )}
                          </div>

                          {/* Card(s) for this time block */}
                          <div className="space-y-2">
                            {entries.map((entry, idx) => {
                              let cardBorder = "border-border";
                              let cardBg = "bg-card";
                              let opacity = "";

                              if (status === "past") {
                                cardBorder = "border-[2px] border-red-500";
                                cardBg = "bg-background";
                                opacity = "opacity-80";
                              } else if (status === "active") {
                                cardBorder = "border-[2px] border-green-500";
                                cardBg = "bg-background";
                              } else if (status === "future") {
                                cardBorder = "border-[2px] border-orange-500";
                                cardBg = "bg-background";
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

      <footer className="mt-16 border-t border-border/50 bg-muted/30">
        <div className="mx-auto max-w-5xl px-6 py-8">
          <div className="flex flex-col items-center gap-4">
            {/* Brand */}
            <div className="flex items-center gap-2">
              <img
                src="/icons/icon-192x192.png"
                alt="UOLHUB"
                className="h-6 w-6 rounded-[4px]"
              />
              <span className="text-sm font-semibold tracking-tight text-foreground">
                UOLHUB
              </span>
            </div>

            {/* Tagline */}
            <p className="text-xs text-muted-foreground text-center max-w-xs">
              University of Lahore — Sargodha Campus class timetable, updated in
              real-time.
            </p>

            {/* Developer credit */}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>Built by</span>
              <a
                href="https://github.com/MuhammadAliyan10"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-primary transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                </svg>
                Aliyan
              </a>
            </div>

            {/* Copyright */}
            <p className="text-[11px] text-muted-foreground/60">
              © {new Date().getFullYear()} UOLHUB · v1.0
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
