"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Gender, Result, Term, getClassesBySchool, getSchools } from "../../lib/database";
import { SessionUser } from "../../lib/auth-types";

const schools = getSchools();
const firstSchool = schools[0];
const firstClass = firstSchool ? getClassesBySchool(firstSchool.id)[0] : undefined;
const scoreKeys = ["cw", "understanding", "creativity", "teamwork", "assignment"] as const;
const scoreLabels: Record<(typeof scoreKeys)[number], string> = {
  cw: "Classwork",
  understanding: "Understanding",
  creativity: "Creativity",
  teamwork: "Teamwork",
  assignment: "Assignment",
};
const sessionOptions = ["2025/2026", "2026/2027", "2027/2028", "2028/2029", "2029/2030", "2030/2031"];

type ResultForm = Record<keyof Result, string>;

const emptyResult: ResultForm = {
  cw: "",
  understanding: "",
  creativity: "",
  teamwork: "",
  assignment: "",
};

const inputClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-100";
const selectClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

export default function AddStudentPage() {
  const router = useRouter();
  const [schoolId, setSchoolId] = useState(firstSchool?.id ?? "");
  const [classId, setClassId] = useState(firstClass?.id ?? "");
  const [terms, setTerms] = useState<Term[]>([]);
  const [selectedSession, setSelectedSession] = useState(sessionOptions[0]);
  const [termId, setTermId] = useState("");
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender>("Female");
  const [result, setResult] = useState<ResultForm>(emptyResult);
  const [status, setStatus] = useState("");
  const [createdPassword, setCreatedPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);

  const classes = useMemo(() => getClassesBySchool(schoolId), [schoolId]);
  const filteredTerms = terms.filter((term) => term.session === selectedSession);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) throw new Error("Login required.");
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

  useEffect(() => {
    fetch(`/api/terms?schoolId=${schoolId}&classId=${classId}`)
      .then((response) => response.json())
      .then((data) => {
        const nextTerms = data.terms ?? [];
        const nextSession =
          sessionOptions.find((session) => nextTerms.some((term: Term) => term.session === session)) ??
          sessionOptions[0];
        const nextTermsForSession = nextTerms.filter((term: Term) => term.session === nextSession);
        setTerms(nextTerms);
        setSelectedSession(nextSession);
        setTermId(nextTermsForSession[0]?.id ?? "");
      })
      .catch(() => setStatus("Unable to load terms."));
  }, [schoolId, classId]);

  const handleSchoolChange = (nextSchoolId: string) => {
    if (currentUser?.role === "teacher") return;
    const nextClass = getClassesBySchool(nextSchoolId)[0];
    setSchoolId(nextSchoolId);
    setClassId(nextClass?.id ?? "");
  };

  const handleSessionChange = (session: string) => {
    const nextTermsForSession = terms.filter((term) => term.session === session);
    setSelectedSession(session);
    setTermId(nextTermsForSession[0]?.id ?? "");
  };

  const handleScore = (key: keyof Result, value: string) => {
    if (value === "") {
      setResult((previous) => ({ ...previous, [key]: "" }));
      return;
    }

    const nextValue = String(Math.max(0, Math.min(20, Number(value) || 0)));
    setResult((previous) => ({ ...previous, [key]: nextValue }));
  };

  const resultPayload: Result = {
    cw: Number(result.cw) || 0,
    understanding: Number(result.understanding) || 0,
    creativity: Number(result.creativity) || 0,
    teamwork: Number(result.teamwork) || 0,
    assignment: Number(result.assignment) || 0,
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!termId) {
      setStatus("Create or select a term before adding a student.");
      return;
    }

    setStatus("");
    setCreatedPassword("");
    setIsSaving(true);

    const response = await fetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schoolId, classId, termId, name, gender, result: resultPayload }),
    });

    const data = await response.json();
    setIsSaving(false);

    if (!response.ok) {
      setStatus(data.error ?? "Unable to save student.");
      return;
    }

    setName("");
    setResult(emptyResult);
    setCreatedPassword(data.student.loginPassword ?? "");
    setStatus("Student saved. Copy the password now.");
  };

  return (
    <main className="min-h-screen bg-gray-50 text-slate-800">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <header className="mb-6 flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-blue-900">Add Student & Score</h1>
            <p className="text-sm text-slate-500">Create a MongoDB student record for report generation.</p>
          </div>
         {currentUser?.role !== "teacher" && <Link className="text-sm font-semibold text-blue-700 underline" href="/terms">
            Setup Terms
          </Link>}
          <Link className="text-sm font-semibold text-blue-700 underline" href="/">
            View Reports
          </Link>
        </header>

        <form onSubmit={handleSubmit} className="grid gap-6 rounded-md border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold">School</label>
              <select
                className={selectClass}
                value={schoolId}
                onChange={(event) => handleSchoolChange(event.target.value)}
                disabled={currentUser?.role === "teacher"}
              >
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">Class / Club</label>
              <select
                className={selectClass}
                value={classId}
                onChange={(event) => setClassId(event.target.value)}
              >
                {classes.map((classRecord) => (
                  <option key={classRecord.id} value={classRecord.id}>
                    {classRecord.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">Session</label>
              <select
                className={selectClass}
                value={selectedSession}
                onChange={(event) => handleSessionChange(event.target.value)}
              >
                {sessionOptions.map((session) => (
                  <option key={session} value={session}>
                    {session}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">Term</label>
              <select
                className={selectClass}
                value={termId}
                onChange={(event) => setTermId(event.target.value)}
              >
                {filteredTerms.map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">Student Name</label>
              <input
                className={inputClass}
                placeholder="e.g. Adunola Yusuf"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold">Gender</label>
              <select
                className={selectClass}
                value={gender}
                onChange={(event) => setGender(event.target.value as Gender)}
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">Scores</label>
            <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 sm:grid-cols-5">
              {scoreKeys.map((key) => (
                <div key={key}>
                  <label className="mb-1 block text-[10px] font-bold uppercase text-gray-500">{scoreLabels[key]}</label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    placeholder=""
                    className="h-11 w-full rounded-md border border-slate-300 bg-white px-2 text-center text-sm font-semibold outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                    value={result[key]}
                    onChange={(event) => handleScore(key, event.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-gray-100 pt-4">
            <span className="text-sm font-semibold text-red-700">{status}</span>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-gray-400"
            >
              {isSaving ? "Saving..." : "Save Student"}
            </button>
          </div>
          {createdPassword ? (
            <div className="rounded-md border border-blue-200 bg-blue-50 p-4">
              <p className="text-sm font-semibold text-blue-950">Student Login Password</p>
              <p className="mt-1 font-mono text-lg font-bold text-blue-900">{createdPassword}</p>
            </div>
          ) : null}
        </form>
      </div>
    </main>
  );
}
