"use client";

import { useState, useEffect, useMemo } from "react";
import { ScheduleEntry } from "@/lib/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

const formSchema = z.object({
  department: z.string().min(1, { message: "Department is required." }),
  semester: z.string().min(1, { message: "Semester is required." }),
  section: z.string(),
  recipient: z.string().min(4, { message: "WhatsApp/Group ID is required." }),
  email: z
    .string()
    .email({ message: "Invalid email format." })
    .endsWith("@student.uol.edu.pk", {
      message: "Please use your official @student.uol.edu.pk university email.",
    }),
  sendTime: z.string().min(1, { message: "Daily send time is required." }),
});

export default function CRPortal() {
  const [data, setData] = useState<ScheduleEntry[]>([]);
  const [, setLoading] = useState(true);
  const [isSuccess, setIsSuccess] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      department: "all",
      semester: "all",
      section: "all",
      recipient: "",
      email: "",
      sendTime: "08:00",
    },
  });

  const departmentValue = form.watch("department");
  const semesterValue = form.watch("semester");

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("/api/schedule");
        const entries: ScheduleEntry[] = await res.json();
        setData(entries);
      } catch (err) {
        console.error("Failed to load schedule", err);
        toast.error("Failed to load university schedule data.");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const departments = useMemo(
    () => Array.from(new Set(data.map((e) => e.department))).sort(),
    [data],
  );

  const semesters = useMemo(() => {
    let filtered = data;
    if (departmentValue !== "all")
      filtered = filtered.filter((e) => e.department === departmentValue);
    return Array.from(
      new Set(filtered.map((e) => e.semester).filter((s) => s && s !== "N/A")),
    ).sort();
  }, [data, departmentValue]);

  const sections = useMemo(() => {
    let filtered = data;
    if (departmentValue !== "all")
      filtered = filtered.filter((e) => e.department === departmentValue);
    if (semesterValue !== "all")
      filtered = filtered.filter((e) => e.semester === semesterValue);
    return Array.from(
      new Set(filtered.map((e) => e.section).filter(Boolean)),
    ).sort();
  }, [data, departmentValue, semesterValue]);

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (values.department === "all" || values.semester === "all") {
      toast.error("Please select a valid Department and Semester.");
      return;
    }

    try {
      const response = await fetch("/api/cr/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const resData = await response.json();

      if (!response.ok) {
        toast.error(resData.error || "Failed to register auto-sender.");
        return;
      }

      toast.success("Successfully registered! The system will now auto-send.");
      setIsSuccess(true);
    } catch (error) {
      toast.error("An unexpected error occurred. Please try again.");
      console.error(error);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground pb-12">
      <header className="sticky top-0 z-50 bg-background border-b border-border shadow-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 -ml-2 hover:bg-muted rounded-full transition-colors"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </Link>
            <h1 className="text-xl font-semibold tracking-tight">
              UOLHUB — CR Portal
            </h1>
            <Badge
              variant="outline"
              className="ml-2 bg-primary/10 text-primary border-primary/20"
            >
              Auto-Sender
            </Badge>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-6 pt-10">
        {isSuccess ? (
          <Card className="shadow-lg border-green-500/30 overflow-hidden">
            <div className="bg-green-500/10 p-12 flex flex-col items-center justify-center text-center">
              <div className="w-20 h-20 bg-green-500 text-white rounded-full flex items-center justify-center mb-6 shadow-lg shadow-green-500/30">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="40"
                  height="40"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-green-700 dark:text-green-400 mb-2">
                Configuration Saved!
              </h2>
              <p className="text-muted-foreground font-medium mb-8 max-w-sm">
                The automated sender has been successfully registered for your
                class. You do not need to do anything else.
              </p>
              <Button
                onClick={() => (window.location.href = "/")}
                variant="outline"
                className="font-bold"
              >
                Return to Dashboard
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-8">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-primary"
                  >
                    <path d="M12 2v4" />
                    <path d="M12 18v4" />
                    <path d="M4.93 4.93l2.83 2.83" />
                    <path d="M16.24 16.24l2.83 2.83" />
                    <path d="M2 12h4" />
                    <path d="M18 12h4" />
                    <path d="M4.93 19.07l2.83-2.83" />
                    <path d="M16.24 7.76l2.83-2.83" />
                  </svg>
                  Auto-Sender Setup
                </CardTitle>
                <CardDescription>
                  Configure your class and group details once. The system will
                  automatically send schedule updates every day.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="space-y-8"
                  >
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">
                        1. Class Target
                      </h3>

                      <FormField
                        control={form.control}
                        name="department"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Department</FormLabel>
                            <Select
                              onValueChange={(val) => {
                                field.onChange(val);
                                form.setValue("semester", "all");
                                form.setValue("section", "all");
                              }}
                              defaultValue={field.value}
                            >
                              <FormControl>
                                <SelectTrigger className="h-12">
                                  <SelectValue placeholder="Select Department" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {departments.map((d) => (
                                  <SelectItem key={d} value={d}>
                                    {d}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {departmentValue !== "all" && (
                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="semester"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Semester</FormLabel>
                                <Select
                                  onValueChange={(val) => {
                                    field.onChange(val);
                                    form.setValue("section", "all");
                                  }}
                                  value={field.value}
                                >
                                  <FormControl>
                                    <SelectTrigger className="h-12">
                                      <SelectValue placeholder="Select Semester" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {semesters.map((s) => (
                                      <SelectItem key={s} value={s}>
                                        Semester {s}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={form.control}
                            name="section"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Section</FormLabel>
                                <Select
                                  onValueChange={field.onChange}
                                  value={field.value}
                                  disabled={semesterValue === "all"}
                                >
                                  <FormControl>
                                    <SelectTrigger className="h-12">
                                      <SelectValue placeholder="Optional" />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    <SelectItem value="all">
                                      All Sections
                                    </SelectItem>
                                    {sections.map((s) => (
                                      <SelectItem key={s} value={s}>
                                        Section {s}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-4 pt-4">
                      <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground border-b border-border pb-2">
                        2. Delivery Configuration
                      </h3>

                      <FormField
                        control={form.control}
                        name="recipient"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>WhatsApp Group / Recipient ID</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g. +923001234567 or Group ID"
                                className="h-12"
                                {...field}
                              />
                            </FormControl>
                            <FormDescription className="text-[11px]">
                              The system will target this recipient for the
                              daily automated messages.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>CR Email Address</FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                placeholder="e.g. name@student.uol.edu.pk"
                                className="h-12"
                                {...field}
                              />
                            </FormControl>
                            <FormDescription className="text-[11px]">
                              We will send schedule updates to this university
                              email.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="sendTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Time to Send (Daily)</FormLabel>
                            <FormControl>
                              <Input
                                type="time"
                                className="h-12 w-full block"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="pt-4">
                      <Button
                        type="submit"
                        disabled={form.formState.isSubmitting}
                        className="w-full h-14 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-lg shadow-md hover:shadow-lg transition-all"
                      >
                        {form.formState.isSubmitting
                          ? "Registering Configuration..."
                          : "Register Auto-Sender"}
                      </Button>
                      <p className="text-center text-[10px] text-muted-foreground mt-3 font-medium uppercase tracking-wider">
                        Powered by Neon PostgreSQL • Automated
                      </p>
                    </div>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
