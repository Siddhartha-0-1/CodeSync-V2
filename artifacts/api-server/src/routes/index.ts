import {
  Router,
  type IRouter,
} from "express";

import healthRouter from "./health";

import authRouter from "../modules/auth/auth.routes";

import workspaceRouter from "../modules/workspace/workspace.routes";

import projectRouter from "../modules/project/project.routes";

import dashboardRouter from "../modules/dashboard/dashboard.routes";

import fileRouter from "../modules/file/file.routes";

import collaborationRouter from "../modules/collaboration/collaboration.routes";

import codeRouter from "../modules/code/code.routes";

import versionControlRouter from "../modules/version-control/version-control.routes";


const router: IRouter =
  Router();


router.use(
  healthRouter,
);

router.use(
  authRouter,
);

router.use(
  workspaceRouter,
);

router.use(
  projectRouter,
);

router.use(
  dashboardRouter,
);

router.use(
  fileRouter,
);

router.use(
  collaborationRouter,
);

router.use(
  codeRouter,
);

router.use(
  versionControlRouter,
);


export default router;