import { ObjectId } from "mongodb";
import { ManagedProject } from "./database";
import { getDb } from "./mongodb";

type ProjectDocument = Omit<ManagedProject, "id"> & {
  _id?: ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type ProjectInput = {
  title: string;
  desc: string;
  achievement: string;
  image: string;
  tags?: string[];
};

const projectsCollection = async () => {
  const db = await getDb();
  const collection = db.collection<ProjectDocument>("projects");
  await collection.createIndex({ title: 1 });
  await collection.createIndex({ tags: 1 });
  return collection;
};

const serializeProject = (project: ProjectDocument): ManagedProject => ({
  id: project._id?.toString() ?? "",
  title: project.title,
  desc: project.desc,
  achievement: project.achievement,
  image: project.image,
  tags: project.tags ?? [],
});

const normalizeProjectInput = (payload: Partial<ProjectInput>): ProjectInput => {
  const title = String(payload.title ?? "").trim();
  const desc = String(payload.desc ?? "").trim();
  const achievement = String(payload.achievement ?? "").trim();
  const image = String(payload.image ?? "").trim();
  const tags = Array.isArray(payload.tags)
    ? payload.tags.map((tag) => String(tag).trim()).filter(Boolean)
    : String(payload.tags ?? "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);

  if (!title || !desc || !achievement) {
    throw new Error("Project title, overview, and achievement are required.");
  }

  return { title, desc, achievement, image, tags };
};

export async function listProjects() {
  const collection = await projectsCollection();
  const projects = await collection.find({}).sort({ title: 1 }).toArray();
  return projects.map(serializeProject);
}

export async function createProject(payload: Partial<ProjectInput>) {
  const input = normalizeProjectInput(payload);
  const collection = await projectsCollection();
  const now = new Date();
  const result = await collection.insertOne({
    ...input,
    createdAt: now,
    updatedAt: now,
  });

  return { id: result.insertedId.toString(), ...input };
}
