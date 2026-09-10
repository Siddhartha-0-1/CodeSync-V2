import { and, eq } from "drizzle-orm";
import {
  db,
  projectFilesTable,
  type ProjectFile,
} from "@workspace/db";

export function validateFileName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "." || trimmed === ".." || trimmed.includes("/")) {
    return null;
  }
  return trimmed;
}

export async function getProjectFile(fileId: string): Promise<ProjectFile | null> {
  const [file] = await db
    .select()
    .from(projectFilesTable)
    .where(eq(projectFilesTable.id, fileId));
  return file ?? null;
}

export async function getParentFile(
  projectId: string,
  parentId: string | null | undefined,
): Promise<ProjectFile | null> {
  if (!parentId) return null;
  const [parent] = await db
    .select()
    .from(projectFilesTable)
    .where(
      and(
        eq(projectFilesTable.id, parentId),
        eq(projectFilesTable.projectId, projectId),
      ),
    );
  return parent ?? null;
}

export function filePath(parent: ProjectFile | null, name: string): string {
  return parent ? `${parent.path}/${name}` : name;
}

export function serializeFile(file: ProjectFile) {
  return {
    id: file.id,
    projectId: file.projectId,
    parentId: file.parentId,
    name: file.name,
    path: file.path,
    type: file.type,
    content: file.content,
    createdBy: file.createdBy,
    updatedBy: file.updatedBy,
    createdAt: file.createdAt.toISOString(),
    updatedAt: file.updatedAt.toISOString(),
  };
}

export async function createStarterFiles(projectId: string, userId: string) {
  const srcId = crypto.randomUUID();
  const now = new Date();
  await db.insert(projectFilesTable).values([
    {
      id: crypto.randomUUID(),
      projectId,
      parentId: null,
      name: "README.md",
      path: "README.md",
      type: "file",
      content: "# Welcome to CodeSync\n\nStart building together.\n",
      createdBy: userId,
      updatedBy: userId,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: srcId,
      projectId,
      parentId: null,
      name: "src",
      path: "src",
      type: "folder",
      content: null,
      createdBy: userId,
      updatedBy: userId,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      projectId,
      parentId: srcId,
      name: "index.ts",
      path: "src/index.ts",
      type: "file",
      content: 'export const project = "CodeSync";\n',
      createdBy: userId,
      updatedBy: userId,
      createdAt: now,
      updatedAt: now,
    },
  ]);
}