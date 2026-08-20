"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ManagedProject } from "../../lib/database";

const emptyProject = {
  title: "",
  desc: "",
  achievement: "",
  image: "",
  tags: "",
};
const inputClass =
  "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-100";
const textareaClass =
  "w-full rounded-md border border-slate-300 bg-white p-3 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ManagedProject[]>([]);
  const [form, setForm] = useState(emptyProject);
  const [search, setSearch] = useState("");
  const [expandedProjectId, setExpandedProjectId] = useState("");
  const [status, setStatus] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const filteredProjects = useMemo(() => {
    const searchText = search.trim().toLowerCase();
    if (!searchText) return projects;

    return projects.filter((project) =>
      [project.title, project.desc, project.achievement, ...(project.tags ?? [])].some((value) =>
        value.toLowerCase().includes(searchText),
      ),
    );
  }, [projects, search]);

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

  useEffect(() => {
    fetch("/api/projects")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Unable to load projects.");
        return data.projects as ManagedProject[];
      })
      .then((nextProjects) => setProjects(nextProjects))
      .catch((error) => setStatus(error instanceof Error ? error.message : "Unable to load projects."));
  }, []);

  const handleImageUpload = async (file?: File) => {
    if (!file) return;

    setStatus("");
    setIsUploading(true);
    const uploadForm = new FormData();
    uploadForm.append("file", file);

    const response = await fetch("/api/uploads", {
      method: "POST",
      body: uploadForm,
    });
    const data = await response.json();
    setIsUploading(false);

    if (!response.ok) {
      setStatus(data.error ?? "Unable to upload image.");
      return;
    }

    setForm((previous) => ({ ...previous, image: data.imageUrl }));
    setStatus("Image uploaded");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("");
    setIsSaving(true);

    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    setIsSaving(false);

    if (!response.ok) {
      setStatus(data.error ?? "Unable to save project.");
      return;
    }

    setForm(emptyProject);
    setProjects((previous) => [...previous, data.project].sort((a, b) => a.title.localeCompare(b.title)));
    setStatus("Project saved");
  };

  return (
    <main className="min-h-screen bg-gray-50 text-slate-800">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-3 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-blue-900">Project Library</h1>
            <p className="text-sm text-slate-500">Reusable projects, overviews, achievements, and images.</p>
          </div>
          <div className="flex gap-4 text-sm font-semibold text-blue-700">
            <Link className="underline" href="/terms">Terms</Link>
            <Link className="underline" href="/">Reports</Link>
          </div>
        </header>

        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(340px,420px)_minmax(0,1fr)]">
          <form onSubmit={handleSubmit} className="grid min-w-0 gap-5 rounded-md border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-6 lg:self-start lg:p-6">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">Add Project</h2>
              <p className="text-sm text-slate-500">Save reusable content for future terms and reports.</p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Title</label>
              <input
                className={inputClass}
                value={form.title}
                onChange={(event) => setForm((previous) => ({ ...previous, title: event.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Overview</label>
              <textarea
                className={`${textareaClass} h-32`}
                value={form.desc}
                onChange={(event) => setForm((previous) => ({ ...previous, desc: event.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Achievement</label>
              <textarea
                className={`${textareaClass} h-28`}
                value={form.achievement}
                onChange={(event) => setForm((previous) => ({ ...previous, achievement: event.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Project Image</label>
              <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-4">
                <input
                  type="file"
                  accept="image/*"
                  className="mb-3 w-full rounded-md border border-slate-300 bg-white p-2 text-sm outline-none"
                  disabled={isUploading}
                  onChange={(event) => handleImageUpload(event.target.files?.[0])}
                />
                <input
                  className={inputClass}
                  placeholder="Uploaded image URL"
                  value={form.image}
                  onChange={(event) => setForm((previous) => ({ ...previous, image: event.target.value }))}
                />
                {form.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="mt-2 h-24 w-36 rounded object-cover" src={form.image} alt="" />
                ) : null}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Tags</label>
              <input
                className={inputClass}
                placeholder="Scratch, Year 4, Robotics"
                value={form.tags}
                onChange={(event) => setForm((previous) => ({ ...previous, tags: event.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="min-h-5 text-sm font-semibold text-slate-600">{status}</span>
              <button
                className="h-10 rounded-md bg-blue-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:bg-gray-400"
                disabled={isSaving || isUploading}
              >
                {isUploading ? "Uploading..." : isSaving ? "Saving..." : "Save Project"}
              </button>
            </div>
          </form>

          <section className="grid min-w-0 content-start gap-3">
            <div className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Saved Projects</h2>
                  <p className="text-sm text-slate-500">{filteredProjects.length} of {projects.length} projects</p>
                </div>
              </div>
              <label className="mb-1 block text-sm font-semibold">Search Project</label>
              <input
                className={inputClass}
                placeholder="Search title, overview, achievement, or tag"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            {filteredProjects.map((project) => {
              const isExpanded = expandedProjectId === project.id;

              return (
                <article key={project.id} className="min-w-0 overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-slate-50"
                  onClick={() => setExpandedProjectId(isExpanded ? "" : project.id)}
                  aria-expanded={isExpanded}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-slate-900">{project.title}</span>
                    <span className="mt-1 line-clamp-1 block text-sm text-slate-500">{project.desc}</span>
                  </span>
                  <span className="shrink-0 rounded border border-slate-200 px-3 py-1 text-xs font-bold uppercase text-blue-800">
                    {isExpanded ? "Hide" : "View"}
                  </span>
                </button>

                  {isExpanded ? (
                    <div className="border-t border-slate-100 p-4">
                      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_180px]">
                        <div className="grid min-w-0 gap-4">
                      <div>
                        <h3 className="text-xs font-bold uppercase text-slate-500">Overview</h3>
                        <p className="mt-1 break-words text-sm leading-6 text-slate-700">{project.desc}</p>
                      </div>
                      <div>
                        <h3 className="text-xs font-bold uppercase text-slate-500">Achievement</h3>
                        <p className="mt-1 break-words text-sm leading-6 text-slate-700">{project.achievement}</p>
                      </div>
                      {project.tags?.length ? (
                        <div className="flex flex-wrap gap-2">
                          {project.tags.map((tag) => (
                            <span key={tag} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-900">
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    {project.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="h-40 w-full rounded-md object-cover lg:h-36" src={project.image} alt="" />
                    ) : (
                      <div className="flex h-40 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-400 lg:h-36">
                        No image
                      </div>
                    )}
                  </div>
                    </div>
                  ) : null}
              </article>
              );
            })}

            {filteredProjects.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No projects match your search.
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}
