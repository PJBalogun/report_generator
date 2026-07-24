"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type SchoolAccess = {
  id: string;
  name: string;
  hasPassword: boolean;
};

const inputClass =
  "h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

export default function SchoolAccessPage() {
  const router = useRouter();
  const [schools, setSchools] = useState<SchoolAccess[]>([]);
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");

  const loadSchools = async () => {
    const response = await fetch("/api/school-passwords");
    const data = await response.json();

    if (!response.ok) {
      setStatus(data.error ?? "Unable to load school access.");
      return;
    }

    setSchools(data.schools);
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (response) => {
        if (!response.ok) throw new Error("Login required.");
        return response.json();
      })
      .then((data) => {
        if (data.user?.role !== "admin") {
          router.push("/");
          return;
        }
        loadSchools();
      })
      .catch(() => router.push("/login"));
  }, [router]);

  const savePassword = async (schoolId: string) => {
    setStatus("");
    const response = await fetch("/api/school-passwords", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schoolId, password: passwords[schoolId] ?? "" }),
    });
    const data = await response.json();

    if (!response.ok) {
      setStatus(data.error ?? "Unable to save password.");
      return;
    }

    setPasswords((previous) => ({ ...previous, [schoolId]: "" }));
    setStatus(`Password saved for ${data.school.schoolName}.`);
    loadSchools();
  };

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-8 text-slate-800">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-blue-900">School Access</h1>
            <p className="text-sm text-slate-500">Set the unique password each school uses for teacher access.</p>
          </div>
          <Link className="text-sm font-semibold text-blue-700 underline" href="/">
            Reports
          </Link>
        </header>

        <section className="grid gap-3">
          {schools.map((school) => (
            <article key={school.id} className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <div className="grid gap-4 md:grid-cols-[1fr_240px_96px] md:items-end">
                <div>
                  <h2 className="font-bold text-slate-900">{school.name}</h2>
                  <p className="text-sm text-slate-500">
                    {school.hasPassword ? "Password configured" : "No password configured"}
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-500">New Password</label>
                  <input
                    className={inputClass}
                    value={passwords[school.id] ?? ""}
                    onChange={(event) =>
                      setPasswords((previous) => ({ ...previous, [school.id]: event.target.value }))
                    }
                  />
                </div>
                <button
                  className="h-10 rounded-md bg-blue-900 px-4 text-sm font-semibold text-white"
                  type="button"
                  onClick={() => savePassword(school.id)}
                >
                  Save
                </button>
              </div>
            </article>
          ))}
        </section>

        <p className="mt-4 text-sm font-semibold text-slate-600">{status}</p>
      </div>
    </main>
  );
}
