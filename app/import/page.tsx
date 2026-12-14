"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Gender,
  Result,
  Student,
  Term,
  getClassesBySchool,
  getSchools,
} from "../../lib/database";
import { SessionUser } from "../../lib/auth-types";
import { DEFAULT_SESSION, preferredSession, SESSION_OPTIONS } from "../../lib/session-options";

const schools = getSchools();
const firstSchool = schools[0];
const firstClass = firstSchool
  ? getClassesBySchool(firstSchool.id)[0]
  : undefined;

const sessionOptions = SESSION_OPTIONS;

const inputClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

const selectClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

const textareaClass =
  "min-h-[420px] w-full rounded-md border border-slate-300 bg-slate-950 p-4 font-mono text-sm text-green-400 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

type BulkStudent = {
  name: string;
  gender: Gender;
  result: Result;
};

type ImportResult = {
  name: string;
  success: boolean;
  action?: "added" | "updated";
  error?: string;
};

const normalizeStudentName = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase();

const exampleJson = `[
  {
    "name": "John Doe",
    "gender": "Male",
    "result": {
      "cw": 15,
      "understanding": 18,
      "creativity": 16,
      "teamwork": 17,
      "assignment": 19
    }
  },
  {
    "name": "Jane Doe",
    "gender": "Female",
    "result": {
      "cw": 17,
      "understanding": 16,
      "creativity": 19,
      "teamwork": 18,
      "assignment": 17
    }
  }
]`;

export default function AddStudentPage() {
  const router = useRouter();

  const [schoolId, setSchoolId] = useState(firstSchool?.id ?? "");
  const [classId, setClassId] = useState(firstClass?.id ?? "");

  const [terms, setTerms] = useState<Term[]>([]);
  const [selectedSession, setSelectedSession] = useState(DEFAULT_SESSION);
  const [termId, setTermId] = useState("");

  const [jsonInput, setJsonInput] = useState("");
  const [namesInput, setNamesInput] = useState("");
  const [defaultGender, setDefaultGender] = useState<Gender>("Female");
  const [nameOnlyResults, setNameOnlyResults] = useState<Result>({
    cw: 0,
    understanding: 0,
    creativity: 0,
    teamwork: 0,
    assignment: 0,
  });

  const [status, setStatus] = useState("");
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);

  const [isImporting, setIsImporting] = useState(false);

  const [progress, setProgress] = useState({
    current: 0,
    total: 0,
  });

  const [importResults, setImportResults] = useState<ImportResult[]>([]);

  const classes = useMemo(
    () => getClassesBySchool(schoolId),
    [schoolId]
  );

  const filteredTerms = terms.filter(
    (term) => term.session === selectedSession
  );

  /*
   * ---------------------------------------------------------
   * AUTHENTICATION
   * ---------------------------------------------------------
   */

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Login required.");
        }

        return response.json();
      })
      .then((data) => {
        const user = data.user as SessionUser;

        if (user.role === "student") {
          router.push("/");
          return;
        }

        setCurrentUser(user);

        if (user.role === "teacher" && user.schoolId) {
          const nextClass = getClassesBySchool(user.schoolId)[0];

          setSchoolId(user.schoolId);
          setClassId(nextClass?.id ?? "");
        }
      })
      .catch(() => router.push("/login"));
  }, [router]);

  /*
   * ---------------------------------------------------------
   * LOAD TERMS
   * ---------------------------------------------------------
   */

  useEffect(() => {
    fetch(`/api/terms?schoolId=${schoolId}&classId=${classId}`)
      .then((response) => response.json())
      .then((data) => {
        const nextTerms = data.terms ?? [];

        const nextSession = preferredSession(nextTerms.map((term: Term) => term.session));

        const nextTermsForSession = nextTerms.filter(
          (term: Term) => term.session === nextSession
        );

        setTerms(nextTerms);
        setSelectedSession(nextSession);
        setTermId(nextTermsForSession[0]?.id ?? "");
      })
      .catch(() => {
        setStatus("Unable to load terms.");
      });
  }, [schoolId, classId]);

  /*
   * ---------------------------------------------------------
   * SCHOOL / CLASS / SESSION / TERM
   * ---------------------------------------------------------
   */

  const handleSchoolChange = (nextSchoolId: string) => {
    if (currentUser?.role === "teacher") return;

    const nextClass = getClassesBySchool(nextSchoolId)[0];

    setSchoolId(nextSchoolId);
    setClassId(nextClass?.id ?? "");
  };

  const handleSessionChange = (session: string) => {
    const nextTermsForSession = terms.filter(
      (term) => term.session === session
    );

    setSelectedSession(session);
    setTermId(nextTermsForSession[0]?.id ?? "");
  };

  /*
   * ---------------------------------------------------------
   * VALIDATE STUDENT JSON
   * ---------------------------------------------------------
   */

  const validateStudents = (value: unknown): BulkStudent[] => {
    if (!Array.isArray(value)) {
      throw new Error("JSON must contain an array of students.");
    }

    if (value.length === 0) {
      throw new Error("The student array cannot be empty.");
    }

    return value.map((student, index) => {
      if (!student || typeof student !== "object") {
        throw new Error(
          `Student ${index + 1} must be an object.`
        );
      }

      const item = student as Record<string, unknown>;

      if (
        typeof item.name !== "string" ||
        !item.name.trim()
      ) {
        throw new Error(
          `Student ${index + 1}: "name" is required.`
        );
      }

      if (
        item.gender !== "Male" &&
        item.gender !== "Female"
      ) {
        throw new Error(
          `Student ${index + 1}: "gender" must be "Male" or "Female".`
        );
      }

      if (
        !item.result ||
        typeof item.result !== "object"
      ) {
        throw new Error(
          `Student ${index + 1}: "result" is required.`
        );
      }

      const result = item.result as Record<string, unknown>;

      const scoreKeys = [
        "cw",
        "understanding",
        "creativity",
        "teamwork",
        "assignment",
      ] as const;

      for (const key of scoreKeys) {
        const score = result[key];

        if (
          typeof score !== "number" ||
          !Number.isFinite(score) ||
          score < 0 ||
          score > 20
        ) {
          throw new Error(
            `Student ${index + 1}: "${key}" must be a number between 0 and 20.`
          );
        }
      }

      return {
        name: item.name.trim(),
        gender: item.gender as Gender,
        result: {
          cw: Number(result.cw),
          understanding: Number(result.understanding),
          creativity: Number(result.creativity),
          teamwork: Number(result.teamwork),
          assignment: Number(result.assignment),
        },
      };
    });
  };

  /*
   * ---------------------------------------------------------
   * SUBMIT ONE STUDENT
   * ---------------------------------------------------------
   */

  const loadExistingStudents = async () => {
    const params = new URLSearchParams({ schoolId, classId, termId });
    const response = await fetch(`/api/students?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Unable to check existing students.");
    return new Map<string, Student>(
      (data.students as Student[]).map((existing) => [normalizeStudentName(existing.name), existing]),
    );
  };

  const handleSubmit = async (
    student: BulkStudent,
    existingByName: Map<string, Student>,
  ): Promise<ImportResult> => {
    try {
      const existing = existingByName.get(normalizeStudentName(student.name));
      const response = await fetch("/api/students", {
        method: existing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(existing ? { id: existing.id } : {}),
          schoolId,
          classId,
          termId,
          name: student.name,
          gender: existing ? existing.gender : student.gender,
          result: student.result,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        return {
          name: student.name,
          success: false,
          error: data.error ?? "Unable to save student.",
        };
      }

      const savedStudent = data.student as Student | undefined;
      if (savedStudent) existingByName.set(normalizeStudentName(savedStudent.name), savedStudent);

      return {
        name: student.name,
        success: true,
        action: existing ? "updated" : "added",
      };
    } catch (error) {
      return {
        name: student.name,
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Network error.",
      };
    }
  };

  /*
   * ---------------------------------------------------------
   * BULK IMPORT
   * ---------------------------------------------------------
   */

  const handleBulkSubmit = async () => {
    setStatus("");
    setImportResults([]);

    if (!termId) {
      setStatus(
        "Create or select a term before importing students."
      );
      return;
    }

    if (!jsonInput.trim()) {
      setStatus("Paste your student JSON first.");
      return;
    }

    let students: BulkStudent[];

    /*
     * Parse JSON
     */

    try {
      const parsed = JSON.parse(jsonInput);

      students = validateStudents(parsed);
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : "Invalid JSON."
      );
      return;
    }

    let existingByName: Map<string, Student>;
    try {
      existingByName = await loadExistingStudents();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to check existing students.");
      return;
    }

    setIsImporting(true);

    setProgress({
      current: 0,
      total: students.length,
    });

    const results: ImportResult[] = [];

    /*
     * Submit each student one by one
     */

    for (let i = 0; i < students.length; i++) {
      const student = students[i];

      const result = await handleSubmit(student, existingByName);

      results.push(result);

      setImportResults([...results]);

      setProgress({
        current: i + 1,
        total: students.length,
      });
    }

    setIsImporting(false);

    const successful = results.filter(
      (result) => result.success
    ).length;
    const updated = results.filter((result) => result.success && result.action === "updated").length;
    const added = successful - updated;

    const failed = results.length - successful;

        if (failed === 0) {
        setStatus(
            `Import complete: ${added} added, ${updated} existing student${updated === 1 ? "" : "s"} updated.`
        );
        setJsonInput(""); // Clears the JSON textarea on complete success
        } else {
        setStatus(
            `Import completed: ${successful} succeeded, ${failed} failed.`
        );
        }
  };

  const downloadNamesTemplate = () => {
    const csv = "name,gender\r\n\"Student name\",Female\r\n";
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "student-names-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleNamesSubmit = async () => {
    setStatus("");
    setImportResults([]);
    if (!termId) {
      setStatus("Create or select a term before importing students.");
      return;
    }
    const names = [...new Set(namesInput.split(/[\n,;\t]+/).map((name) => name.trim()).filter(Boolean))];
    if (names.length === 0) {
      setStatus("Paste one student name per line first.");
      return;
    }
    let existingByName: Map<string, Student>;
    try {
      existingByName = await loadExistingStudents();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to check existing students.");
      return;
    }
    setIsImporting(true);
    setProgress({ current: 0, total: names.length });
    const results: ImportResult[] = [];
    for (let index = 0; index < names.length; index++) {
      const result = await handleSubmit({ name: names[index], gender: defaultGender, result: nameOnlyResults }, existingByName);
      results.push(result);
      setImportResults([...results]);
      setProgress({ current: index + 1, total: names.length });
    }
    setIsImporting(false);
    const successful = results.filter((result) => result.success).length;
    const updated = results.filter((result) => result.success && result.action === "updated").length;
    const added = successful - updated;
    const failed = results.length - successful;
    setStatus(failed ? `Import completed: ${added} added, ${updated} updated, ${failed} failed.` : `Import complete: ${added} added, ${updated} existing student${updated === 1 ? "" : "s"} updated.`);
    if (failed === 0) setNamesInput("");
  };

  /*
   * ---------------------------------------------------------
   * UI
   * ---------------------------------------------------------
   */

  return (
    <main className="min-h-screen bg-gray-50 text-slate-800">
      <div className="mx-auto max-w-6xl px-6 py-8">

        {/* HEADER */}

        <header className="mb-6 flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-blue-900">
              Bulk Add Students & Scores
            </h1>

            <p className="text-sm text-slate-500">
              Paste a JSON array to import multiple students at once.
            </p>
          </div>

          <div className="flex gap-4">
            {currentUser?.role !== "teacher" && (
              <Link
                className="text-sm font-semibold text-blue-700 underline"
                href="/terms"
              >
                Setup Terms
              </Link>
            )}

            <Link
              className="text-sm font-semibold text-blue-700 underline"
              href="/"
            >
              View Reports
            </Link>
          </div>
        </header>

        <div className="grid gap-6">

          {/* SCHOOL / CLASS / SESSION / TERM */}

          <section className="rounded-md border border-slate-200 bg-white p-6 shadow-sm">

            <h2 className="mb-4 text-lg font-bold text-blue-900">
              Import Settings
            </h2>

            <div className="grid gap-4 md:grid-cols-2">

              {/* SCHOOL */}

              <div>
                <label className="mb-1 block text-sm font-semibold">
                  School
                </label>

                <select
                  className={selectClass}
                  value={schoolId}
                  onChange={(event) =>
                    handleSchoolChange(event.target.value)
                  }
                  disabled={currentUser?.role === "teacher"}
                >
                  {schools.map((school) => (
                    <option
                      key={school.id}
                      value={school.id}
                    >
                      {school.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* CLASS */}

              <div>
                <label className="mb-1 block text-sm font-semibold">
                  Class / Club
                </label>

                <select
                  className={selectClass}
                  value={classId}
                  onChange={(event) =>
                    setClassId(event.target.value)
                  }
                >
                  {classes.map((classRecord) => (
                    <option
                      key={classRecord.id}
                      value={classRecord.id}
                    >
                      {classRecord.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* SESSION */}

              <div>
                <label className="mb-1 block text-sm font-semibold">
                  Session
                </label>

                <select
                  className={selectClass}
                  value={selectedSession}
                  onChange={(event) =>
                    handleSessionChange(event.target.value)
                  }
                >
                  {sessionOptions.map((session) => (
                    <option
                      key={session}
                      value={session}
                    >
                      {session}
                    </option>
                  ))}
                </select>
              </div>

              {/* TERM */}

              <div>
                <label className="mb-1 block text-sm font-semibold">
                  Term
                </label>

                <select
                  className={selectClass}
                  value={termId}
                  onChange={(event) =>
                    setTermId(event.target.value)
                  }
                >
                  {filteredTerms.map((term) => (
                    <option
                      key={term.id}
                      value={term.id}
                    >
                      {term.name}
                    </option>
                  ))}
                </select>
              </div>

            </div>
          </section>

          <section className="rounded-md border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-blue-900">Bulk add names only</h2>
                <p className="text-sm text-slate-500">For Year 6 or another selected class. Paste one name per line; records start with zero scores.</p>
              </div>
              <button type="button" onClick={downloadNamesTemplate} className="rounded border border-slate-300 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-slate-50">Download CSV template</button>
            </div>
            <div className="grid gap-4 md:grid-cols-[220px_1fr]">
              <div>
                <label className="mb-1 block text-sm font-semibold">Default gender</label>
                <select className={selectClass} value={defaultGender} onChange={(event) => setDefaultGender(event.target.value as Gender)} disabled={isImporting}>
                  <option>Female</option><option>Male</option>
                </select>
                <p className="mt-2 text-xs text-slate-500">Use a separate import for students with a different gender.</p>
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold">Student names</label>
                <textarea value={namesInput} onChange={(event) => setNamesInput(event.target.value)} disabled={isImporting} placeholder={"Amina Yusuf\nChinedu Okafor\nGrace Bello"} className="min-h-36 w-full rounded-md border border-slate-300 p-3 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100" />
              </div>
            </div>
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-4">
              <p className="mb-3 text-sm font-semibold text-amber-900">Starting scores (each from 0 to 20)</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {([ ["cw", "Classwork"], ["understanding", "Understanding"], ["creativity", "Creativity"], ["teamwork", "Teamwork"], ["assignment", "Assignment"] ] as const).map(([key, label]) => (
                  <label key={key} className="text-xs font-semibold text-slate-700">{label}<input type="number" min="0" max="20" className="mt-1 h-10 w-full rounded border border-slate-300 px-2 text-sm" value={nameOnlyResults[key]} disabled={isImporting} onChange={(event) => setNameOnlyResults((current) => ({ ...current, [key]: Math.max(0, Math.min(20, Number(event.target.value))) }))} /></label>
                ))}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">CSV is a fillable template for names and gender. Paste names above to add the selected group.</p>
              <button type="button" onClick={handleNamesSubmit} disabled={isImporting} className="rounded bg-blue-900 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:bg-gray-400">{isImporting ? `Importing ${progress.current}/${progress.total}...` : "Add Names in Bulk"}</button>
            </div>
          </section>

          {/* JSON INPUT */}

          <section className="rounded-md border border-slate-200 bg-white p-6 shadow-sm">

            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-blue-900">
                  Student JSON
                </h2>

                <p className="text-sm text-slate-500">
              Existing names in the selected class and term have scores updated; their saved name and gender are kept. New names are added with the imported gender.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setJsonInput(exampleJson)}
                disabled={isImporting}
                className="rounded border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Load Example
              </button>
            </div>

            <textarea
              value={jsonInput}
              onChange={(event) =>
                setJsonInput(event.target.value)
              }
              disabled={isImporting}
              placeholder={exampleJson}
              className={textareaClass}
              spellCheck={false}
            />

            <div className="mt-3 rounded-md bg-slate-50 p-3">
              <p className="mb-2 text-xs font-bold uppercase text-slate-500">
                Expected format
              </p>

              <pre className="overflow-x-auto text-xs text-slate-600">
{`[
  {
    "name": "John Doe",
    "gender": "Male",
    "result": {
      "cw": 15,
      "understanding": 18,
      "creativity": 16,
      "teamwork": 17,
      "assignment": 19
    }
  }
]`}
              </pre>
            </div>

          </section>

          {/* PROGRESS */}

          {(isImporting || progress.total > 0) && (
            <section className="rounded-md border border-slate-200 bg-white p-6 shadow-sm">

              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">
                  Import Progress
                </span>

                <span className="text-sm font-bold text-blue-900">
                  {progress.current} / {progress.total}
                </span>
              </div>

              <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-900 transition-all"
                  style={{
                    width:
                      progress.total > 0
                        ? `${
                            (progress.current /
                              progress.total) *
                            100
                          }%`
                        : "0%",
                  }}
                />
              </div>

            </section>
          )}

          {/* STATUS */}

          {status && (
            <div
              className={`rounded-md border p-4 text-sm font-semibold ${
                status.includes("failed")
                  ? "border-red-200 bg-red-50 text-red-700"
                  : status.includes("Successfully")
                  ? "border-green-200 bg-green-50 text-green-700"
                  : "border-blue-200 bg-blue-50 text-blue-700"
              }`}
            >
              {status}
            </div>
          )}

          {/* RESULTS */}

        {/* RESULTS (SINGLE LIVE STATUS DIV) */}

        {importResults.length > 0 && (() => {
        const latestIndex = importResults.length - 1;
        const latestResult = importResults[latestIndex];

        return (
            <section className="rounded-md border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-blue-900">
                Latest Import Status
            </h2>

            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-900 text-xs font-bold text-white">
                    #{importResults.length}
                </span>

                <span className="text-sm font-semibold text-slate-800">
                    {latestResult.name}
                </span>
                </div>

                {latestResult.success ? (
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                    {latestResult.action === "updated" ? "Updated existing student" : "Added new student"}
                </span>
                ) : (
                <div className="text-right">
                    <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
                    Failed
                    </span>

                    {latestResult.error && (
                    <p className="mt-1 text-xs text-red-600">
                        {latestResult.error}
                    </p>
                    )}
                </div>
                )}
            </div>
            </section>
        );
        })()}

          {/* IMPORT BUTTON */}

          <section className="flex items-center justify-between rounded-md border border-slate-200 bg-white p-6 shadow-sm">

            <div>
              <p className="text-sm font-semibold text-slate-800">
                Ready to import?
              </p>

              <p className="text-xs text-slate-500">
                Students will be submitted one at a time.
              </p>
            </div>

            <button
              type="button"
              onClick={handleBulkSubmit}
              disabled={isImporting}
              className="rounded bg-blue-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-gray-400"
            >
              {isImporting
                ? `Importing ${progress.current}/${progress.total}...`
                : "Import Students"}
            </button>

          </section>

        </div>
      </div>
    </main>
  );
}

