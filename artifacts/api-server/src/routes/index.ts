import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "../modules/auth/auth.routes";
import workspaceRouter from "../modules/workspace/workspace.routes";
import projectRouter from "../modules/project/project.routes";
import dashboardRouter from "../modules/dashboard/dashboard.routes";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(workspaceRouter);
router.use(projectRouter);
router.use(dashboardRouter);

export default router;
