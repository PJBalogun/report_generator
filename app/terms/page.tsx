"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ManagedProject,
  Student,
  Term,
  getClassById,
  getClassesBySchool,
  getSchoolById,
  getSchools,
} from "../../lib/database";
import { termNameOptions } from "../../lib/term-options";
import { DEFAULT_SESSION, SESSION_OPTIONS } from "../../lib/session-options";

const schools = getSchools();
const firstSchool = schools[0];
const firstClass = firstSchool ? getClassesBySchool(firstSchool.id)[0] : undefined;
const sessionOptions = SESSION_OPTIONS;
const inputClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-100";
const selectClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

export default function TermsPage() {
  const router = useRouter();
  const [schoolId, setSchoolId] = useState(firstSchool?.id ?? "");
  const [classId, setClassId] = useState(firstClass?.id ?? "");
  const [name, setName] = useState<(typeof termNameOptions)[number]>("First Term");
  const [session, setSession] = useState(DEFAULT_SESSION);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [projects, setProjects] = useState<ManagedProject[]>([]);
  const [terms, setTerms] = useState<Term[]>([]);
  const [legacyStudents, setLegacyStudents] = useState<Student[]>([]);
  const [cleanupTermId, setCleanupTermId] = useState("");
  const [selectedSession, setSelectedSession] = useState("all");
  const [status, setStatus] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [editingTermId, setEditingTermId] = useState("");

  const classes = useMemo(() => getClassesBySchool(schoolId), [schoolId]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) throw new Error("Login required.");
        return response.json();
      })
      .then((data) => {
        if (data.user?.role !== "admin") router.push("/");
      })
      .catch(() => router.push("/login"));
  }, [router]);
  const filteredTerms =
    selectedSession === "all" ? terms : terms.filter((term) => term.session === selectedSession);

  useEffect(() => {
    fetch("/api/projects")
      .then((response) => response.json())
      .then((data) => setProjects(data.projects ?? []))
      .catch(() => setStatus("Unable to load projects."));
  }, []);

  useEffect(() => {
    fetch(`/api/terms?schoolId=${schoolId}&classId=${classId}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load terms.");
        return data.terms as Term[];
      })
      .then((nextTerms) => {
        setTerms(nextTerms);
        setCleanupTermId(nextTerms[0]?.id ?? "");
        setSelectedSession("all");
      })
      .catch((error) => setStatus(error instanceof Error ? error.message : "Unable to load terms."));
  }, [schoolId, classId]);

  useEffect(() => {
    fetch(`/api/students/legacy?schoolId=${schoolId}&classId=${classId}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load old records.");
        return data.students as Student[];
      })
      .then((students) => setLegacyStudents(students))
      .catch((error) => setStatus(error instanceof Error ? error.message : "Unable to load old records."));
  }, [schoolId, classId]);

  const handleSchoolChange = (nextSchoolId: string) => {
    const nextClass = getClassesBySchool(nextSchoolId)[0];
    setSchoolId(nextSchoolId);
    setClassId(nextClass?.id ?? "");
  };

  const toggleProject = (projectId: string) => {
    setProjectIds((previous) =>
      previous.includes(projectId)
        ? previous.filter((id) => id !== projectId)
        : [...previous, projectId],
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("");
    setIsSaving(true);

    const response = await fetch("/api/terms", {
      method: editingTermId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(editingTermId ? { id: editingTermId } : {}), schoolId, classId, name, session, projectIds }),
    });
    const data = await response.json();
    setIsSaving(false);

    if (!response.ok) {
      setStatus(data.error ?? "Unable to save term.");
      return;
    }

    setName("First Term");
    setProjectIds([]);
    setEditingTermId("");
    setTerms((previous) => editingTermId
      ? previous.map((term) => term.id === data.term.id ? data.term : term)
      : [data.term, ...previous]);
    setCleanupTermId(data.term.id);
    setStatus(editingTermId ? "Term updated" : "Term saved");
  };

  const startEditingTerm = (term: Term) => {
    setSchoolId(term.schoolId);
    setClassId(term.classId);
    setName(term.name as (typeof termNameOptions)[number]);
    setSession(term.session);
    setProjectIds(term.projectIds);
    setEditingTermId(term.id);
    setStatus("Editing saved term");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const duplicateTerm = (term: Term) => {
    setSchoolId(term.schoolId);
    setClassId(term.classId);
    setName(term.name as (typeof termNameOptions)[number]);
    setSession(term.session);
    setProjectIds([...term.projectIds]);
    setEditingTermId("");
    setStatus("Term details copied. Save to create a duplicate.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const removeTerm = async (term: Term) => {
    if (!window.confirm(`Delete ${term.name} (${term.session}) for ${getClassById(term.classId)?.name ?? "this class"}? Terms with student records cannot be deleted.`)) return;
    const response = await fetch(`/api/terms?id=${encodeURIComponent(term.id)}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) {
      setStatus(data.error ?? "Unable to delete term.");
      return;
    }
    setTerms((previous) => previous.filter((item) => item.id !== term.id));
    if (cleanupTermId === term.id) setCleanupTermId(terms.find((item) => item.id !== term.id)?.id ?? "");
    if (editingTermId === term.id) setEditingTermId("");
    setStatus(`${term.name} deleted`);
  };

  const assignLegacyStudents = async () => {
    if (!cleanupTermId) {
      setStatus("Select a saved term before assigning old records.");
      return;
    }

    setStatus("");
    const response = await fetch("/api/students/legacy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schoolId, classId, termId: cleanupTermId }),
    });
    const data = await response.json();

    if (!response.ok) {
      setStatus(data.error ?? "Unable to assign old records.");
      return;
    }

    setLegacyStudents(data.skipped ?? []);
    setStatus(`Assigned ${data.assigned?.length ?? 0} old records. Skipped ${data.skipped?.length ?? 0} duplicate records.`);
  };

  return (
    <main className="min-h-screen bg-gray-50 text-slate-800">
      <div className="mx-auto max-w-6xl px-6 py-8">
        <header className="mb-6 flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-blue-900">Term Setup</h1>
            <p className="text-sm text-slate-500">Choose the projects that should appear for a class and term.</p>
          </div>
          <div className="flex gap-4 text-sm font-semibold text-blue-700">
            <Link className="underline" href="/projects">Projects</Link>
            <Link className="underline" href="/">Reports</Link>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[460px_1fr]">
          <form onSubmit={handleSubmit} className="grid gap-5 rounded-md border border-slate-200 bg-white p-6 shadow-sm">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">{editingTermId ? "Edit Term" : "Create Term"}</h2>
              <p className="text-sm text-slate-500">Bind a school/class term to the projects used in the report.</p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">School</label>
              <select
                className={selectClass}
                value={schoolId}
                onChange={(event) => handleSchoolChange(event.target.value)}
              >
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>{school.name}</option>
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
                  <option key={classRecord.id} value={classRecord.id}>{classRecord.name}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-semibold">Term Name</label>
                <select
                  className={selectClass}
                  value={name}
                  onChange={(event) => setName(event.target.value as (typeof termNameOptions)[number])}
                >
                  {termNameOptions.map((termName) => (
                    <option key={termName} value={termName}>
                      {termName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold">Session</label>
                <select
                  className={inputClass}
                  value={session}
                  onChange={(event) => setSession(event.target.value)}
                >
                  {sessionOptions.map((sessionOption) => (
                    <option key={sessionOption} value={sessionOption}>
                      {sessionOption}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="block text-sm font-semibold">Projects</label>
                <span className="text-xs font-bold uppercase text-blue-800">{projectIds.length} selected</span>
              </div>
              <div className="max-h-80 space-y-2 overflow-y-auto rounded-md border border-slate-200 bg-slate-50 p-3">
                {projects.map((project) => (
                  <label key={project.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-transparent bg-white p-3 text-sm shadow-sm transition hover:border-blue-200">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={projectIds.includes(project.id)}
                      onChange={() => toggleProject(project.id)}
                    />
                    <span>
                      <span className="block font-semibold text-slate-900">{project.title}</span>
                      <span className="line-clamp-2 block text-xs text-slate-500">{project.desc}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-gray-100 pt-4">
              <span className="text-sm font-semibold text-slate-600">{status}</span>
              <button
                className="h-10 rounded-md bg-blue-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:bg-gray-400"
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : editingTermId ? "Save Changes" : "Save Term"}
              </button>
            </div>
            {editingTermId ? <button type="button" className="text-sm font-semibold text-slate-600 underline" onClick={() => { setEditingTermId(""); setName("First Term"); setProjectIds([]); setStatus(""); }}>Cancel edit</button> : null}
          </form>

          <section className="grid content-start gap-3">
            <div className="rounded-md border border-amber-200 bg-amber-50 p-4 shadow-sm">
              <div className="mb-3 border-b border-amber-200 pb-3">
                <h2 className="text-lg font-bold text-amber-950">Old Records Without Term</h2>
                <p className="text-sm text-amber-800">
                  Assign old student records to the correct term so they stop appearing in the wrong place.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <label className="mb-1 block text-sm font-semibold">Assign to saved term</label>
                  <select
                    className={selectClass}
                    value={cleanupTermId}
                    onChange={(event) => setCleanupTermId(event.target.value)}
                  >
                    {terms.map((term) => (
                      <option key={term.id} value={term.id}>
                        {term.name} - {term.session}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="h-11 rounded-md bg-amber-800 px-4 text-sm font-semibold text-white disabled:bg-slate-400"
                  disabled={legacyStudents.length === 0 || !cleanupTermId}
                  onClick={assignLegacyStudents}
                >
                  Assign {legacyStudents.length}
                </button>
              </div>
              {legacyStudents.length ? (
                <p className="mt-3 text-xs font-semibold text-amber-900">
                  {legacyStudents.map((student) => student.name).slice(0, 5).join(", ")}
                  {legacyStudents.length > 5 ? ` and ${legacyStudents.length - 5} more` : ""}
                </p>
              ) : (
                <p className="mt-3 text-xs font-semibold text-amber-900">No old records found for this school/class.</p>
              )}
            </div>

            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Saved Terms</h2>
                  <p className="text-sm text-slate-500">Filter terms by academic session.</p>
                </div>
                <span className="text-xs font-bold uppercase text-blue-800">{filteredTerms.length} terms</span>
              </div>
              <label className="mb-1 block text-sm font-semibold">Session Filter</label>
              <select
                className={selectClass}
                value={selectedSession}
                onChange={(event) => setSelectedSession(event.target.value)}
              >
                <option value="all">All sessions</option>
                {sessionOptions.map((termSession) => (
                  <option key={termSession} value={termSession}>
                    {termSession}
                  </option>
                ))}
              </select>
            </div>

            {filteredTerms.map((term) => (
              <article key={term.id} className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="font-bold text-slate-900">{term.name} - {term.session}</h3>
                <p className="text-sm text-slate-500">
                  {getSchoolById(term.schoolId)?.name} / {getClassById(term.classId)?.name}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-blue-800">{term.projectIds.length} selected projects</p>
                  <div className="flex gap-2">
                    <button type="button" className="rounded border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-800" onClick={() => startEditingTerm(term)}>Edit</button>
                    <button type="button" className="rounded border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700" onClick={() => duplicateTerm(term)}>Duplicate</button>
                    <button type="button" className="rounded border border-red-200 px-3 py-1 text-xs font-semibold text-red-700" onClick={() => removeTerm(term)}>Delete</button>
                  </div>
                </div>
              </article>
            ))}

            {filteredTerms.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No terms found for this session.
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}
