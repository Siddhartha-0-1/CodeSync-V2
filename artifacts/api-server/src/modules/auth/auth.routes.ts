import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq, or } from "drizzle-orm";
import {
  AuthResponse,
  GetCurrentUserResponse,
  LoginBody,
  LoginResponse,
  RegisterBody,
  RegisterResponse,
} from "@workspace/api-zod";
import { db, usersTable } from "@workspace/db";
import {
  AuthenticatedRequest,
  createToken,
  requireAuth,
  userId,
} from "../../middleware/auth";
import { sendError, validationErrors } from "../../utils/api";
import { serializeUser } from "../../utils/serializers";

const router: IRouter = Router();

router.post("/auth/register", async (req, res): Promise<void> => {
  const parsed = RegisterBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "Please correct the highlighted fields", validationErrors(parsed.error));
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const username = parsed.data.username.trim();
  const [existing] = await db
    .select({ id: usersTable.id, email: usersTable.email, username: usersTable.username })
    .from(usersTable)
    .where(or(eq(usersTable.email, email), eq(usersTable.username, username)));

  if (existing) {
    const field = existing.email === email ? "email" : "username";
    sendError(res, 409, `That ${field} is already in use`, [
      { field, message: `This ${field} is already registered` },
    ]);
    return;
  }

  const [user] = await db
    .insert(usersTable)
    .values({
      id: crypto.randomUUID(),
      name: parsed.data.name.trim(),
      username,
      email,
      passwordHash: await bcrypt.hash(parsed.data.password, 12),
      emailVerified: false,
    })
    .returning();

  const body = {
    success: true,
    message: "Account created",
    data: { user: serializeUser(user), token: createToken(user.id) },
  };
  res.status(201).json(RegisterResponse.parse(body));
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "Please enter a valid email and password", validationErrors(parsed.error));
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email));

  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    sendError(res, 401, "Invalid email or password");
    return;
  }

  const body = {
    success: true,
    message: "Welcome back",
    data: { user: serializeUser(user), token: createToken(user.id) },
  };
  res.json(LoginResponse.parse(body));
});

router.get(
  "/auth/me",
  requireAuth,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const user = await getUser(userId(req));
    if (!user) {
      sendError(res, 401, "User account not found");
      return;
    }
    res.json(
      GetCurrentUserResponse.parse({
        success: true,
        message: "Current user",
        data: serializeUser(user),
      }),
    );
  },
);

async function getUser(id: string) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  return user;
}

export default router;