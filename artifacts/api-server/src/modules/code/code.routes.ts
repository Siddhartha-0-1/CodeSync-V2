import { randomUUID } from "node:crypto";

import {
  spawn,
} from "node:child_process";

import {
  mkdtemp,
  rm,
  writeFile,
  chmod,
} from "node:fs/promises";

import {
  tmpdir,
} from "node:os";

import {
  join,
  basename,
  extname,
} from "node:path";

import {
  Router,
  type IRouter,
} from "express";

import {
  requireAuth,
  type AuthenticatedRequest,
  userId,
} from "../../middleware/auth";

import {
  getProjectContext,
} from "../../utils/projects";

import {
  getProjectFile,
} from "../../utils/project-files";

import {
  sendError,
} from "../../utils/api";


const router: IRouter =
  Router();

/*
 * ONLINE COMPILER
 * PRODUCTION EXECUTION
 */
const ONLINE_COMPILER_API_URL =
  "https://api.onlinecompiler.io/api/run-code-sync/";

type OnlineCompilerResult = {
  stdout?: string;
  stderr?: string;
  output?: string;
  error?: string;
  exitCode?: number;
  exit_code?: number;
  status?: string;
};

async function executeOnlineCompiler(
  language: SupportedLanguage,
  code: string,
  input: string,
): Promise<ExecutionResult> {
  const apiKey =
    process.env.ONLINE_COMPILER_API_KEY;

  if (!apiKey) {
    return {
      stdout: "",
      stderr:
        "OnlineCompiler API key is not configured.",
      exitCode: 1,
      timedOut: false,
    };
  }

  const compilerMap: Record<
    SupportedLanguage,
    string
  > = {
    python: "python-3.14",
    c: "gcc-15",
    cpp: "g++-15",
    java: "openjdk-25",
  };

  const compiler =
    compilerMap[language];

  const response =
    await fetch(
      ONLINE_COMPILER_API_URL,
      {
        method: "POST",

        headers: {
          Authorization:
            apiKey,

          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          compiler,
          code,
          input,
        }),

        signal:
          AbortSignal.timeout(
            EXECUTION_TIMEOUT,
          ),
      },
    );

  if (!response.ok) {
    const errorText =
      await response.text();

    return {
      stdout: "",
      stderr:
        `OnlineCompiler request failed (${response.status}): ${errorText}`,
      exitCode: 1,
      timedOut: false,
    };
  }

  const result =
    (await response.json()) as {
      output?: string;
      error?: string;
      status?: string;
      exit_code?: number;
    };

  return {
    stdout:
      limitOutput(
        result.output ?? "",
      ),

    stderr:
      limitOutput(
        result.error ?? "",
      ),

    exitCode:
      typeof result.exit_code ===
      "number"
        ? result.exit_code
        : result.status ===
            "success"
          ? 0
          : 1,

    timedOut:
      result.exit_code === 124,
  };
}
/*
 * EXECUTION LIMITS
 */
const MAX_CODE_SIZE =
  200 * 1024;

const MAX_INPUT_SIZE =
  64 * 1024;

const EXECUTION_TIMEOUT =
  10_000;

const MAX_OUTPUT_SIZE =
  64 * 1024;


/*
 * SUPPORTED LANGUAGES
 */
type SupportedLanguage =
  | "python"
  | "java"
  | "c"
  | "cpp";


type ExecutionResult = {
  stdout: string;

  stderr: string;

  exitCode: number;

  timedOut: boolean;
};


/*
 * GET LANGUAGE FROM FILE NAME
 */
function getLanguageFromFileName(
  fileName: string,
): SupportedLanguage | null {
  const extension =
    extname(
      fileName,
    ).toLowerCase();


  switch (extension) {
    case ".py":
      return "python";

    case ".java":
      return "java";

    case ".c":
      return "c";

    case ".cpp":
    case ".cc":
    case ".cxx":
      return "cpp";

    default:
      return null;
  }
}


/*
 * CREATE SAFE FILE NAME
 */
function getSafeFileName(
  fileName: string,
): string {
  const name =
    basename(
      fileName,
    ).replace(
      /[^a-zA-Z0-9._-]/g,
      "_",
    );


  return (
    name ||
    "Main.txt"
  );
}


/*
 * GET JAVA CLASS NAME
 */
function getJavaClassName(
  fileName: string,
): string {
  return basename(
    fileName,
    ".java",
  );
}


/*
 * LIMIT OUTPUT
 */
function limitOutput(
  value: string,
): string {
  if (
    value.length <=
    MAX_OUTPUT_SIZE
  ) {
    return value;
  }


  return (
    value.slice(
      0,
      MAX_OUTPUT_SIZE,
    ) +
    "\n\n[Output truncated]"
  );
}


/*
 * BUILD RUN COMMAND
 */
function getRunCommand(
  language: SupportedLanguage,
  fileName: string,
): string[] {
  switch (language) {
    case "python":
      return [
        "python3",
        fileName,
      ];


    case "java": {
      const className =
        getJavaClassName(
          fileName,
        );


      return [
        "sh",
        "-c",
        `javac "${fileName}" && java -cp /workspace "${className}"`,
      ];
    }


    case "c":
      return [
        "sh",
        "-c",
        `gcc "${fileName}" -O2 -o program && ./program`,
      ];


    case "cpp":
      return [
        "sh",
        "-c",
        `g++ "${fileName}" -O2 -std=c++17 -o program && ./program`,
      ];
  }
}


/*
 * EXECUTE DOCKER PROCESS
 */
function executeDocker(
  dockerArguments: string[],
  input: string,
): Promise<ExecutionResult> {
  return new Promise(
    (
      resolve,
    ) => {
      const process =
        spawn(
          "docker",
          dockerArguments,
          {
            stdio: [
              "pipe",
              "pipe",
              "pipe",
            ],
          },
        );


      let stdout = "";

      let stderr = "";

      let outputTruncated =
        false;

      let timedOut =
        false;

      let settled =
        false;


      const finish = (
        result: ExecutionResult,
      ) => {
        if (settled) {
          return;
        }


        settled = true;

        clearTimeout(
          timeout,
        );


        resolve(
          result,
        );
      };


      const timeout =
        setTimeout(
          () => {
            timedOut =
              true;


            process.kill(
              "SIGTERM",
            );


            setTimeout(
              () => {
                if (
                  !process.killed
                ) {
                  process.kill(
                    "SIGKILL",
                  );
                }
              },
              500,
            );
          },
          EXECUTION_TIMEOUT,
        );


      process.stdout.on(
        "data",
        (
          chunk: Buffer,
        ) => {
          if (
            stdout.length >=
            MAX_OUTPUT_SIZE
          ) {
            outputTruncated =
              true;

            return;
          }


          stdout +=
            chunk.toString(
              "utf8",
            );


          if (
            stdout.length >
            MAX_OUTPUT_SIZE
          ) {
            stdout =
              stdout.slice(
                0,
                MAX_OUTPUT_SIZE,
              );

            outputTruncated =
              true;
          }
        },
      );


      process.stderr.on(
        "data",
        (
          chunk: Buffer,
        ) => {
          if (
            stderr.length >=
            MAX_OUTPUT_SIZE
          ) {
            outputTruncated =
              true;

            return;
          }


          stderr +=
            chunk.toString(
              "utf8",
            );


          if (
            stderr.length >
            MAX_OUTPUT_SIZE
          ) {
            stderr =
              stderr.slice(
                0,
                MAX_OUTPUT_SIZE,
              );

            outputTruncated =
              true;
          }
        },
      );


      process.on(
  "error",
  (
    error: NodeJS.ErrnoException,
  ) => {
          finish({
            stdout,

            stderr:
              error.code ===
              "ENOENT"
                ? "Docker is not available. Please start Docker Desktop."
                : error.message,

            exitCode: 1,

            timedOut: false,
          });
        },
      );


      process.on(
        "close",
        (
          code,
        ) => {
          if (
            outputTruncated
          ) {
            stderr +=
              "\n\n[Output truncated]";
          }


          if (
            timedOut
          ) {
            stderr +=
              `\n\nExecution timed out after ${EXECUTION_TIMEOUT / 1000} seconds.`;
          }


          finish({
            stdout:
              limitOutput(
                stdout,
              ),

            stderr:
              limitOutput(
                stderr,
              ),

            exitCode:
              code ?? 1,

            timedOut,
          });
        },
      );


      if (
        input.length > 0
      ) {
        process.stdin.write(
          input,
        );
      }


      process.stdin.end();
    },
  );
}


/*
 * RUN CODE
 */
router.post(
  "/code/run",

  requireAuth,

  async (
    req: AuthenticatedRequest,
    res,
  ): Promise<void> => {
    const {
      projectId,
      fileId,
      content,
      input,
    } =
      req.body ?? {};


    /*
     * VALIDATE PROJECT
     */
    if (
      typeof projectId !==
        "string" ||
      !projectId
    ) {
      sendError(
        res,
        400,
        "Valid project ID is required",
      );

      return;
    }


    /*
     * VALIDATE FILE
     */
    if (
      typeof fileId !==
        "string" ||
      !fileId
    ) {
      sendError(
        res,
        400,
        "Valid file ID is required",
      );

      return;
    }


    /*
     * VALIDATE CODE
     */
    if (
      typeof content !==
      "string"
    ) {
      sendError(
        res,
        400,
        "Code content is required",
      );

      return;
    }


    if (
      Buffer.byteLength(
        content,
        "utf8",
      ) >
      MAX_CODE_SIZE
    ) {
      sendError(
        res,
        413,
        "Code is too large",
      );

      return;
    }


    /*
     * STANDARD INPUT
     */
    const standardInput =
      typeof input ===
      "string"
        ? input
        : "";


    if (
      Buffer.byteLength(
        standardInput,
        "utf8",
      ) >
      MAX_INPUT_SIZE
    ) {
      sendError(
        res,
        413,
        "Input is too large",
      );

      return;
    }


    /*
     * VERIFY PROJECT ACCESS
     */
    const context =
      await getProjectContext(
        projectId,
        userId(req),
      );


    if (!context) {
      sendError(
        res,
        404,
        "Project not found",
      );

      return;
    }


    /*
     * VERIFY FILE
     */
    const file =
      await getProjectFile(
        fileId,
      );


    if (
      !file ||
      file.projectId !==
        projectId
    ) {
      sendError(
        res,
        404,
        "File not found",
      );

      return;
    }


    if (
      file.type !==
      "file"
    ) {
      sendError(
        res,
        400,
        "Folders cannot be executed",
      );

      return;
    }


    /*
     * DETECT LANGUAGE
     */
    const language =
      getLanguageFromFileName(
        file.name,
      );


    if (!language) {
      sendError(
        res,
        400,
        "Unsupported language. Supported languages are Python, Java, C and C++.",
      );

      return;
    }


    /*
     * TEMPORARY EXECUTION
     * DIRECTORY
     */
    const executionId =
      randomUUID();


    const executionDirectory =
      await mkdtemp(
        join(
          tmpdir(),
          `codesync-${executionId}-`,
        ),
      );


    try {
      const safeFileName =
        getSafeFileName(
          file.name,
        );


      const codeFilePath =
        join(
          executionDirectory,
          safeFileName,
        );


      /*
       * WRITE CODE
       */
      await writeFile(
        codeFilePath,
        content,
        "utf8",
      );


      /*
       * DOCKER USER ACCESS
       */
      await chmod(
        executionDirectory,
        0o777,
      );


      await chmod(
        codeFilePath,
        0o666,
      );


      const runCommand =
        getRunCommand(
          language,
          safeFileName,
        );


      /*
       * SANDBOXED DOCKER
       * EXECUTION
       */
      const dockerArguments = [
        "run",
        
        "-i",

        "--rm",


        "--network",
        "none",

        "--cpus",
        "0.5",

        "--memory",
        "256m",

        "--memory-swap",
        "256m",

        "--pids-limit",
        "64",

        "--read-only",

        "--tmpfs",
        "/tmp:rw,size=64m",

        "--security-opt",
        "no-new-privileges",

        "--cap-drop",
        "ALL",

        "--volume",
        `${executionDirectory}:/workspace:rw`,

        "--workdir",
        "/workspace",

        "codesync-runner:latest",

        ...runCommand,
      ];


 const startTime =
  Date.now();


const result =
  process.env.NODE_ENV ===
  "production"
    ? await await executeOnlineCompiler(
  language,
  content,
  standardInput,
)
    : await executeDocker(
        dockerArguments,
        standardInput,
      );


const executionTime =
  Date.now() -
  startTime;


      res.json({
        success: true,

        message:
          result.timedOut
            ? "Execution timed out"
            : result.exitCode ===
                0
              ? "Code executed successfully"
              : "Code execution failed",

        data: {
          language,

          stdout:
            result.stdout,

          stderr:
            result.stderr,

          exitCode:
            result.exitCode,

          timedOut:
            result.timedOut,

          executionTime,
        },
      });
    } catch (
      error
    ) {
      req.log?.error(
        {
          error,
        },
        "Code execution failed",
      );


      sendError(
        res,
        500,
        "Unable to execute code",
      );
    } finally {
      await rm(
        executionDirectory,
        {
          recursive: true,

          force: true,
        },
      );
    }
  },
);


export default router;