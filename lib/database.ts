import { GLOBAL_DATA } from "./data";

export type Gender = "Female" | "Male";
export type ScoreKey = "cw" | "understanding" | "creativity" | "teamwork" | "assignment";
export type Result = Record<ScoreKey, number>;

export type School = {
  id: string;
  name: string;
};

export type ClassRecord = {
  id: string;
  schoolId: string;
  name: string;
};

export type Project = {
  id: string;
  classId: string;
  title: string;
  desc: string;
  achievement: string;
  image: string;
};

export type ManagedProject = {
  id: string;
  title: string;
  desc: string;
  achievement: string;
  image: string;
  tags?: string[];
};

export type Term = {
  id: string;
  schoolId: string;
  classId: string;
  name: string;
  session: string;
  projectIds: string[];
};

export type Student = {
  id: string;
  schoolId: string;
  classId: string;
  termId?: string;
  name: string;
  gender: Gender;
  result: Result;
  remarks?: string;
};

export type RemarkLevel = "Excellent" | "Very Good" | "Developing";

type Database = {
  schools: School[];
  classes: ClassRecord[];
  projects: Project[];
  students: Student[];
};

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const database = Object.entries(GLOBAL_DATA).reduce<Database>(
  (db, [schoolName, classes]) => {
    const schoolId = slug(schoolName);
    db.schools.push({ id: schoolId, name: schoolName });

    Object.entries(classes).forEach(([className, classData]) => {
      const classId = `${schoolId}-${slug(className)}`;
      db.classes.push({ id: classId, schoolId, name: className });

      classData.projects.forEach((project, index) => {
        db.projects.push({
          id: `${classId}-project-${index + 1}`,
          classId,
          title: project.title,
          desc: project.desc,
          achievement: project.achievement,
          image: classData.images[index] ?? "",
        });
      });
    });

    return db;
  },
  { schools: [], classes: [], projects: [], students: [] },
);

export const getSchools = () => database.schools;

export const getClassesBySchool = (schoolId: string) =>
  database.classes.filter((classRecord) => classRecord.schoolId === schoolId);

export const getSchoolById = (schoolId: string) =>
  database.schools.find((school) => school.id === schoolId);

export const getClassById = (classId: string) =>
  database.classes.find((classRecord) => classRecord.id === classId);

export const getClassReportDetails = (classId: string) => {
  const projects = database.projects.filter((project) => project.classId === classId);

  return {
    projects: projects.map((project) => ({
      id: project.id,
      classId: project.classId,
      title: project.title,
      desc: project.desc,
      achievement: project.achievement,
    })),
    images: projects.map((project) => project.image).filter(Boolean),
  };
};

export const getResultTotal = (result: Result) =>
  Object.values(result).reduce((total, score) => total + Number(score || 0), 0);

export const getRemarkLevel = (result: Result): RemarkLevel => {
  const total = getResultTotal(result);

  if (total >= 85) return "Excellent";
  if (total >= 70) return "Very Good";
  return "Developing";
};

export const generateRemark = (student: Pick<Student, "name" | "gender">, result: Result) => {
  const firstName = student.name ? student.name.split(" ")[0] : "The student";
  const heShe = student.gender === "Male" ? "He" : "She";
  const hisHer = student.gender === "Male" ? "his" : "her";
  const himHer = student.gender === "Male" ? "him" : "her";
  const level = getRemarkLevel(result);

  const remarks: Record<RemarkLevel, string> = {
    Excellent: `${firstName} produced an excellent result this term. ${heShe} shows strong understanding of coding and robotics concepts, completes tasks with confidence, and brings creativity to ${hisHer} project work. ${firstName}'s focus and consistency make ${himHer} well prepared for more advanced challenges.`,
    "Very Good": `${firstName} achieved a very good result this term. ${heShe} understands the key coding and robotics concepts and contributes positively during practical work. With continued attention to detail and regular practice, ${heShe.toLowerCase()} can push ${hisHer} project outcomes even higher.`,
    Developing: `${firstName} is developing steadily this term. ${heShe} participates in class and is building confidence with coding and robotics tasks. More consistent practice, careful completion of class work, and support during projects will help ${himHer} improve ${hisHer} result.`,
  };

  return remarks[level];
};
