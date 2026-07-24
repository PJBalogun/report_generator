"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSchools } from "../../lib/database";
import { UserRole } from "../../lib/auth-types";

const schools = getSchools();
const inputClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100";
const selectClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>("teacher");
  const [schoolId, setSchoolId] = useState(schools[0]?.id ?? "");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    setPassword("");
    setStatus("");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setStatus("");

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, schoolId, name, password }),
    });
    const data = await response.json();
    setIsLoading(false);

    if (!response.ok) {
      setStatus(data.error ?? "Unable to login.");
      return;
    }

    router.push("/");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 text-slate-800">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-md border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 border-b border-slate-100 pb-4">
          <h1 className="text-2xl font-bold text-blue-900">YEP Report Login</h1>
          <p className="text-sm text-slate-500">Use your school, student, or admin access.</p>
        </div>

        <div className="grid gap-4">
          <div>
            <label className="mb-1 block text-sm font-semibold">Role</label>
            <select className={selectClass} value={role} onChange={(event) => handleRoleChange(event.target.value as UserRole)}>
              <option value="teacher">Teacher / School</option>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          {role === "teacher" ? (
            <div>
              <label className="mb-1 block text-sm font-semibold">School</label>
              <select className={selectClass} value={schoolId} onChange={(event) => setSchoolId(event.target.value)}>
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>{school.name}</option>
                ))}
              </select>
            </div>
          ) : null}

          {role === "student" ? (
            <div>
              <label className="mb-1 block text-sm font-semibold">Student Name</label>
              <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} />
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-sm font-semibold">Password</label>
            <input
              className={inputClass}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-sm font-semibold text-red-700">{status}</span>
            <button
              className="h-10 rounded-md bg-blue-900 px-5 text-sm font-semibold text-white disabled:bg-slate-400"
              disabled={isLoading}
            >
              {isLoading ? "Logging in..." : "Login"}
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
