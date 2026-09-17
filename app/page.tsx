"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Gender,
  ManagedProject,
  Result,
  Student,
  Term,
  generateRemark,
  getClassById,
  getClassesBySchool,
  getRemarkLevel,
  getResultTotal,
  getSchoolById,
  getSchools,
} from "../lib/database";
import { SessionUser } from "../lib/auth-types";

const PDFView = dynamic(() => import("../components/PDFViewerComponent"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-white">Loading PDF...</div>,
});

const schools = getSchools();
const initialSchool = schools[0];
const initialClass = initialSchool ? getClassesBySchool(initialSchool.id)[0] : undefined;
const sessionOptions = ["2025/2026", "2026/2027", "2027/2028", "2028/2029", "2029/2030", "2030/2031"];
const scoreKeys = ["cw", "understanding", "creativity", "teamwork", "assignment"] as const;
const scoreLabels: Record<(typeof scoreKeys)[number], string> = {
  cw: "Classwork",
  understanding: "Understanding",
  creativity: "Creativity",
  teamwork: "Teamwork",
  assignment: "Assignment",
};
const fallbackScores: Result = {
  cw: 0,
  understanding: 0,
  creativity: 0,
  teamwork: 0,
  assignment: 0,
};

type EditorState = {
  id: string;
  name: string;
  gender: Gender;
  result: Result;
  remarks: string;
};

const selectClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 shadow-sm outline-none transition hover:border-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";
const filterLabelClass = "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500";

export default function Home() {
  const router = useRouter();
  const [selectedSchoolId, setSelectedSchoolId] = useState(initialSchool?.id ?? "");
  const [selectedClassId, setSelectedClassId] = useState(initialClass?.id ?? "");
  const [terms, setTerms] = useState<Term[]>([]);
  const [selectedSession, setSelectedSession] = useState(sessionOptions[0]);
  const [selectedTermId, setSelectedTermId] = useState("");
  const [projects, setProjects] = useState<ManagedProject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [status, setStatus] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  const availableClasses = useMemo(() => getClassesBySchool(selectedSchoolId), [selectedSchoolId]);
  const selectedSchool = getSchoolById(selectedSchoolId) ?? schools[0];
  const activeClass = getClassById(selectedClassId) ?? availableClasses[0];
  const filteredTerms = terms.filter((term) => term.session === selectedSession);
  const selectedTerm = filteredTerms.find((term) => term.id === selectedTermId);
  const selectedStudent = students.find((student) => student.id === selectedStudentId) ?? students[0];
  const selectedProjects = projects.filter((project) => selectedTerm?.projectIds.includes(project.id));
  const activeScores = selectedStudent?.result ?? fallbackScores;
  const activeRemarks =
    selectedStudent?.remarks || (selectedStudent ? generateRemark(selectedStudent, activeScores) : "");
  const canEdit = currentUser?.role === "admin" || currentUser?.role === "teacher";
  const canResetPassword = currentUser?.role === "admin";
  const isAdmin = currentUser?.role === "admin";
  const isStudent = currentUser?.role === "student";

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) throw new Error("Login required.");
        return response.json();
      })
      .then((data) => {
        const user = data.user as SessionUser;
        setCurrentUser(user);

        if (user.role === "teacher" && user.schoolId) {
          setSelectedSchoolId(user.schoolId);
        }

        if (user.role === "student") {
          if (user.schoolId) setSelectedSchoolId(user.schoolId);
          if (user.classId) setSelectedClassId(user.classId);
          if (user.termId) {
            setSelectedTermId(user.termId);
          }
        }
      })
      .catch(() => router.push("/login"))
      .finally(() => setIsLoadingAuth(false));
  }, [router]);

  useEffect(() => {
    fetch("/api/projects")
      .then((response) => response.json())
      .then((data) => setProjects(data.projects ?? []))
      .catch(() => setStatus("Unable to load project library."));
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/terms?schoolId=${selectedSchoolId}&classId=${selectedClassId}`, {
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((data) => {
        const nextTerms = data.terms ?? [];
        const studentTerm = currentUser?.role === "student"
          ? nextTerms.find((term: Term) => term.id === currentUser.termId)
          : undefined;
        const nextSession = studentTerm?.session ??
          sessionOptions.find((session) => nextTerms.some((term: Term) => term.session === session)) ??
          sessionOptions[0];
        const nextTermsForSession = nextTerms.filter((term: Term) => term.session === nextSession);
        setTerms(nextTerms);
        setSelectedSession(nextSession);
        setSelectedTermId(studentTerm?.id ?? nextTermsForSession[0]?.id ?? "");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setStatus("Unable to load terms.");
      });

    return () => controller.abort();
  }, [selectedSchoolId, selectedClassId, currentUser]);

  useEffect(() => {
    const controller = new AbortController();

    if (!selectedTermId) {
      Promise.resolve().then(() => {
        if (!controller.signal.aborted) {
          setStudents([]);
          setSelectedStudentId("");
        }
      });
      return () => controller.abort();
    }

    Promise.resolve().then(() => setStatus("Loading students..."));

    fetch(`/api/students?schoolId=${selectedSchoolId}&classId=${selectedClassId}&termId=${selectedTermId}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load students.");
        return data.students as Student[];
      })
      .then((nextStudents) => {
        setStudents(nextStudents);
        setSelectedStudentId(nextStudents[0]?.id ?? "");
        setStatus("");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setStudents([]);
        setSelectedStudentId("");
        setStatus(error instanceof Error ? error.message : "Unable to load students.");
      });

    return () => controller.abort();
  }, [selectedSchoolId, selectedClassId, selectedTermId]);

  const handleSchoolChange = (schoolId: string) => {
    if (currentUser?.role === "teacher" || currentUser?.role === "student") return;
    const nextClass = getClassesBySchool(schoolId)[0];
    setSelectedSchoolId(schoolId);
    setSelectedClassId(nextClass?.id ?? "");
  };

  const handleSessionChange = (session: string) => {
    const nextTermsForSession = terms.filter((term) => term.session === session);
    setSelectedSession(session);
    setSelectedTermId(nextTermsForSession[0]?.id ?? "");
  };

  const openEditor = (student: Student) => {
    if (!canEdit) return;
    setResetPassword("");
    setEditor({
      id: student.id,
      name: student.name,
      gender: student.gender,
      result: student.result,
      remarks: student.remarks || generateRemark(student, student.result),
    });
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const updateEditorScore = (key: keyof Result, value: string) => {
    if (!editor) return;

    const nextResult = {
      ...editor.result,
      [key]: Math.max(0, Math.min(20, Number(value) || 0)),
    };
    setEditor({
      ...editor,
      result: nextResult,
      remarks: generateRemark({ name: editor.name, gender: editor.gender }, nextResult),
    });
  };

  const saveEditor = async () => {
    if (!editor) return;
    setIsSaving(true);
    setStatus("");

    const response = await fetch("/api/students", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editor.id,
        schoolId: selectedSchoolId,
        classId: selectedClassId,
        termId: selectedTermId,
        name: editor.name,
        gender: editor.gender,
        result: editor.result,
        remarks: editor.remarks,
      }),
    });

    const data = await response.json();
    setIsSaving(false);

    if (!response.ok) {
      setStatus(data.error ?? "Unable to save student.");
      return;
    }

    const savedStudent = data.student as Student & { loginPassword?: string };
    setStudents((previous) =>
      previous.map((student) => (student.id === savedStudent.id ? savedStudent : student)),
    );
    setSelectedStudentId(savedStudent.id);
    setEditor(null);
    setStatus(savedStudent.loginPassword ? `Saved. Student password: ${savedStudent.loginPassword}` : "Saved");
  };

  const resetStudentPassword = async () => {
    if (!editor || !canResetPassword) return;
    setStatus("");
    setResetPassword("");

    const response = await fetch("/api/students/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: editor.id }),
    });

    const data = await response.json();
    if (!response.ok) {
      setStatus(data.error ?? "Unable to reset student password.");
      return;
    }

    setResetPassword(data.loginPassword);
    setStatus("Password reset. Share the new password with the student.");
  };

  const credentialCsvUrl = `/api/student-credentials?schoolId=${encodeURIComponent(selectedSchoolId)}&classId=${encodeURIComponent(selectedClassId)}&termId=${encodeURIComponent(selectedTermId)}`;

  const pdfPayload = {
    schoolName: selectedSchool?.name ?? "School Name",
    className: activeClass?.name ?? "Class Name",
    studentName: selectedStudent?.name || "Student Name",
    scores: activeScores,
    remarks: activeRemarks,
    remarkLevel: getRemarkLevel(activeScores),
    projectDefaults: {
      projects: selectedProjects.map((project) => ({
        id: project.id,
        classId: selectedClassId,
        title: project.title,
        desc: project.desc,
        achievement: project.achievement,
      })),
      images: selectedProjects.map((project) => project.image).filter(Boolean),
    },
  };

  if (isLoadingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 text-slate-800">
        <div className="text-center text-sm font-semibold text-slate-600">Loading YEP Reports...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 text-slate-800">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-blue-900">YEP Reports</h1>
            <p className="text-sm text-slate-500">View reports, inspect scores, and edit students in a modal.</p>
          </div>
          <nav className="flex flex-wrap gap-4 text-sm font-semibold text-blue-700">
            {canEdit ? <Link className="underline" href="/add">Add Student</Link> : null}
            {currentUser?.role === "admin" ? <Link className="underline" href="/terms">Terms</Link> : null}
            {currentUser?.role === "admin" ? <Link className="underline" href="/projects">Projects</Link> : null}
            {currentUser?.role === "admin" ? (
              <Link className="underline" href="/admin/school-access">School Access</Link>
            ) : null}
            {isAdmin ? (
              <a className="underline" href={credentialCsvUrl}>
                Download Password CSV
              </a>
            ) : null}
            {currentUser?.role === "admin" ? (
              <Link className="underline" href="/import">
                Import Results
              </Link>
            ) : null}
            <button className="font-semibold text-blue-700 underline" type="button" onClick={logout}>
              Logout
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-6 xl:grid-cols-[1fr_640px]">
        <section className="grid content-start gap-5">
          {!isStudent ? (
          <div className="rounded-md border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <h2 className="text-sm font-bold uppercase text-slate-800">Filters</h2>
                <p className="text-xs text-slate-500">Choose the report group to view.</p>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-900">{students.length} students</span>
            </div>
            <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label className={filterLabelClass}>School</label>
              <select
                className={selectClass}
                value={selectedSchoolId}
                onChange={(event) => handleSchoolChange(event.target.value)}
                disabled={currentUser?.role === "teacher" || currentUser?.role === "student"}
              >
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>{school.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={filterLabelClass}>Class / Club</label>
              <select
                className={selectClass}
                value={activeClass?.id ?? ""}
                onChange={(event) => setSelectedClassId(event.target.value)}
                disabled={isStudent}
              >
                {availableClasses.map((classRecord) => (
                  <option key={classRecord.id} value={classRecord.id}>{classRecord.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={filterLabelClass}>Session</label>
              <select
                className={selectClass}
                value={selectedSession}
                onChange={(event) => handleSessionChange(event.target.value)}
                disabled={isStudent}
              >
                {sessionOptions.map((session) => (
                  <option key={session} value={session}>{session}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={filterLabelClass}>Term</label>
              <select
                className={selectClass}
                value={selectedTermId}
                onChange={(event) => setSelectedTermId(event.target.value)}
                disabled={isStudent}
              >
                {filteredTerms.map((term) => (
                  <option key={term.id} value={term.id}>{term.name}</option>
                ))}
              </select>
            </div>
            </div>
          </div>
          ) : null}

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Students</h2>
            <span className="text-sm font-semibold text-slate-500">{status}</span>
          </div>

          <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm">
            <div className="grid min-w-[790px] grid-cols-[1.6fr_100px_repeat(4,70px)_90px_76px] items-center gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold uppercase text-slate-500">
              <span>Student</span>
              <span className="text-center">Classwork</span>
              <span className="text-center">U</span>
              <span className="text-center">C</span>
              <span className="text-center">T</span>
              <span className="text-center">A</span>
              <span className="text-center">Total</span>
              <span className="text-right">Action</span>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[760px] divide-y divide-slate-100">
                {students.map((student) => {
                  const total = getResultTotal(student.result);
                  const isSelected = student.id === selectedStudent?.id;

                  return (
                    <div
                      key={student.id}
                      className={`grid min-w-[790px] grid-cols-[1.6fr_100px_repeat(4,70px)_90px_76px] items-center gap-3 px-4 py-3 text-sm transition ${isSelected ? "bg-blue-50" : "bg-white hover:bg-slate-50"}`}
                    >
                      <button
                        className="min-w-0 text-left"
                        type="button"
                        onClick={() => setSelectedStudentId(student.id)}
                      >
                        <span className="block truncate font-bold text-slate-900">{student.name}</span>
                        <span className="block text-xs text-slate-500">{student.gender} / {getRemarkLevel(student.result)}</span>
                      </button>
                      {scoreKeys.map((key) => (
                        <span key={key} className="rounded bg-slate-100 px-2 py-1 text-center font-semibold text-slate-800">
                          {student.result[key]}
                        </span>
                      ))}
                      <span className="text-center font-bold text-blue-900">{total}/100</span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditor(student)}
                          className="justify-self-end rounded border border-blue-200 px-3 py-1 text-sm font-semibold text-blue-800"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {students.length === 0 ? (
            <div className="rounded border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-slate-500">
              No students found for this school, class, and term.
            </div>
          ) : null}
        </section>

        <section className="flex min-h-[720px] flex-col overflow-hidden rounded border border-gray-200 bg-gray-700">
          <div className="flex items-center justify-between bg-gray-800 px-4 py-2 text-xs text-white">
            <span>Preview & Download</span>
            <span>{selectedTerm ? `${selectedTerm.name} - ${selectedTerm.session}` : "No term selected"}</span>
          </div>
          <div className="flex-1">
            <PDFView key={`${selectedStudent?.id}-${selectedTermId}-${selectedProjects.length}`} data={pdfPayload} />
          </div>
        </section>
      </div>

      {editor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between border-b border-gray-200 pb-4">
              <div>
                <h2 className="text-xl font-bold text-blue-900">Edit Student</h2>
                <p className="text-sm text-slate-500">Changes are saved to MongoDB.</p>
              </div>
              <button className="text-sm font-semibold text-slate-500" type="button" onClick={() => setEditor(null)}>
                Close
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-semibold">Student Name</label>
                <input
                  className="w-full rounded border border-gray-300 p-2 outline-none"
                  value={editor.name}
                  onChange={(event) =>
                    setEditor({
                      ...editor,
                      name: event.target.value,
                      remarks: generateRemark({ name: event.target.value, gender: editor.gender }, editor.result),
                    })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold">Gender</label>
                <select
                  className="w-full rounded border border-gray-300 p-2 outline-none"
                  value={editor.gender}
                  onChange={(event) => {
                    const nextGender = event.target.value as Gender;
                    setEditor({
                      ...editor,
                      gender: nextGender,
                      remarks: generateRemark({ name: editor.name, gender: nextGender }, editor.result),
                    });
                  }}
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
            </div>

            <div className="mt-5">
              <label className="mb-2 block text-sm font-semibold">Scores</label>
              <div className="grid gap-3 sm:grid-cols-5">
                {scoreKeys.map((key) => (
                  <div key={key}>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-gray-500">{scoreLabels[key]}</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      className="w-full rounded border border-gray-300 p-2 text-center outline-none"
                      value={editor.result[key]}
                      onChange={(event) => updateEditorScore(key, event.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-sm font-semibold">Remarks</label>
                <button
                  type="button"
                  className="text-xs font-semibold text-blue-700 underline"
                  onClick={() =>
                    setEditor({
                      ...editor,
                      remarks: generateRemark({ name: editor.name, gender: editor.gender }, editor.result),
                    })
                  }
                >
                  Reset
                </button>
              </div>
              <textarea
                className="h-36 w-full rounded border border-gray-300 p-2 text-sm outline-none"
                value={editor.remarks}
                onChange={(event) => setEditor({ ...editor, remarks: event.target.value })}
              />
            </div>

            {canResetPassword ? (
              <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-amber-950">Student Password</h3>
                    <p className="text-xs text-amber-800">Reset creates a new login password for this student.</p>
                  </div>
                  <button
                    type="button"
                    className="rounded bg-amber-700 px-4 py-2 text-sm font-semibold text-white"
                    onClick={resetStudentPassword}
                  >
                    Reset Password
                  </button>
                </div>
                {resetPassword ? (
                  <div className="mt-3 rounded border border-amber-300 bg-white p-3 text-sm">
                    New password: <span className="font-mono font-bold text-amber-950">{resetPassword}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-gray-100 pt-4">
              <button
                type="button"
                className="rounded border border-gray-300 px-4 py-2 text-sm font-semibold"
                onClick={() => setEditor(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={saveEditor}
                className="rounded bg-blue-900 px-4 py-2 text-sm font-semibold text-white disabled:bg-gray-400"
              >
                {isSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
