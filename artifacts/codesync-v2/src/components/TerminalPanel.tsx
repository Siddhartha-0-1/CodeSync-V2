import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  Loader2,
  Play,
  RotateCcw,
  Terminal,
  X,
} from "lucide-react";

import type {
  WorkspaceFile,
} from "./FileExplorer";


type ExecutionResponse = {
  success: boolean;

  message: string;

  data?: {
    language: string;

    stdout: string;

    stderr: string;

    exitCode: number;

    timedOut: boolean;

    executionTime: number;
  };
};


type TerminalPanelProps = {
  projectId: string;

  activeFile: WorkspaceFile | null;

  onClose: () => void;
};


type ExecutionStatus =
  | "idle"
  | "running"
  | "success"
  | "error";


const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:3000";

function isRunnableLanguage(
  language: string,
) {
  return [
    "python",
    "java",
    "c",
    "c++",
    "cpp",
  ].includes(
    language.toLowerCase(),
  );
}


/*
 * GET AUTH TOKEN
 */
function getAuthToken(): string | null {
  return localStorage.getItem("codesync_access_token");
}


export default function TerminalPanel({
  projectId,
  activeFile,
  onClose,
}: TerminalPanelProps) {

  const [
    input,
    setInput,
  ] = useState("");


  const [
    output,
    setOutput,
  ] = useState("");


  const [
    status,
    setStatus,
  ] = useState<ExecutionStatus>(
    "idle",
  );


  const [
    executionTime,
    setExecutionTime,
  ] = useState<
    number | null
  >(null);


  const [
    isInputOpen,
    setIsInputOpen,
  ] = useState(true);


  const outputRef =
    useRef<HTMLDivElement | null>(
      null,
    );


  const isRunning =
    status === "running";


  const isSupported =
    activeFile
      ? isRunnableLanguage(
          activeFile.language,
        )
      : false;


  /*
   * AUTO SCROLL OUTPUT
   */
  useEffect(() => {

    if (!outputRef.current) {
      return;
    }


    outputRef.current.scrollTop =
      outputRef.current.scrollHeight;

  }, [
    output,
    status,
  ]);


  /*
   * RESET TERMINAL
   * WHEN ACTIVE FILE CHANGES
   */
  useEffect(() => {

    setOutput("");

    setStatus("idle");

    setExecutionTime(null);

  }, [
    activeFile?.id,
  ]);


  /*
   * RUN CODE
   */
  const handleRunCode =
    async () => {

      if (!activeFile) {

        setStatus("error");

        setOutput(
          "No file selected.",
        );

        return;

      }


      if (!isSupported) {

        setStatus("error");

        setExecutionTime(null);

        setOutput(
          [
            `Cannot execute ${activeFile.language}.`,
            "",
            "Supported languages:",
            "• Python (.py)",
            "• Java (.java)",
            "• C (.c)",
            "• C++ (.cpp)",
          ].join("\n"),
        );

        return;

      }


      if (!projectId) {

        setStatus("error");

        setOutput(
          "Invalid project ID.",
        );

        return;

      }


      /*
       * GET JWT TOKEN
       */
      const token =
        getAuthToken();


      if (!token) {

        setStatus("error");

        setExecutionTime(null);

        setOutput(
          [
            "Authentication is required.",
            "",
            "No authentication token was found.",
            "",
            "Please:",
            "1. Log in again",
            "2. Refresh the application",
            "3. Try running the code again",
          ].join("\n"),
        );

        return;

      }


      setStatus("running");

      setExecutionTime(null);

      setOutput(
        `Running ${activeFile.name}...`,
      );


      try {

        const response =
          await fetch(
            `${API_BASE_URL}/api/code/run`,
            {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json",

                "Authorization":
                  `Bearer ${token}`,
              },


              /*
               * IMPORTANT:
               *
               * Do NOT use:
               * credentials: "include"
               *
               * Authentication is handled
               * using the Bearer JWT token.
               */
              body:
                JSON.stringify({
                  projectId,

                  fileId:
                    activeFile.id,

                  content:
                    activeFile.content,

                  input,
                }),
            },
          );


        let result:
          ExecutionResponse;


        try {

          result =
            await response.json();

        } catch {

          throw new Error(
            "Invalid response from execution server.",
          );

        }


        if (!response.ok) {

          throw new Error(
            result.message ||
            "Unable to execute code.",
          );

        }


        if (!result.data) {

          throw new Error(
            result.message ||
            "Invalid execution response.",
          );

        }


        const {
          stdout,
          stderr,
          exitCode,
          timedOut,
          executionTime:
            resultExecutionTime,
        } = result.data;


        const sections:
          string[] = [];


        if (
          stdout.trim()
        ) {

          sections.push(
            stdout.trimEnd(),
          );

        }


        if (
          stderr.trim()
        ) {

          if (
            sections.length > 0
          ) {

            sections.push("");

          }


          sections.push(
            stderr.trimEnd(),
          );

        }


        if (
          sections.length === 0
        ) {

          sections.push(
            "Program finished with no output.",
          );

        }


        if (timedOut) {

          sections.push(
            "",
            "Execution timed out.",
          );

        }


        sections.push(
          "",
          `Process finished with exit code ${exitCode}.`,
        );


        setOutput(
          sections.join("\n"),
        );


        setExecutionTime(
          resultExecutionTime,
        );


        if (
          exitCode === 0 &&
          !timedOut
        ) {

          setStatus("success");

        } else {

          setStatus("error");

        }

      } catch (error) {

        console.error(
          "Code execution error:",
          error,
        );


        const message =
          error instanceof Error
            ? error.message
            : "Unable to execute code.";


        setStatus("error");

        setExecutionTime(null);

        setOutput(
          [
            "Execution failed.",
            "",
            message,
            "",
            "Check:",
            "1. You are logged in",
            "2. Authentication token is available",
            "3. API server is running",
            "4. Docker Desktop is running",
            "5. Code runner image is configured",
          ].join("\n"),
        );

      }

    };


  /*
   * CLEAR TERMINAL
   */
  const handleClear = () => {

    setOutput("");

    setStatus("idle");

    setExecutionTime(null);

  };


  return (

    <section className="workspace-terminal">


      {/* HEADER */}

      <div className="workspace-terminal-header">


        <div className="workspace-terminal-title">

          <Terminal size={16} />

          <span>
            TERMINAL
          </span>


          {activeFile && (

            <span className="workspace-terminal-file">

              {activeFile.name}

            </span>

          )}


          {status === "running" && (

            <Loader2
              size={14}
              className="workspace-terminal-spinner"
            />

          )}

        </div>


        <div className="workspace-terminal-actions">


          {executionTime !== null && (

            <span className="workspace-terminal-time">

              {executionTime} ms

            </span>

          )}


          <button
            type="button"
            className="workspace-terminal-run"
            onClick={handleRunCode}
            disabled={
              isRunning ||
              !activeFile
            }
            title="Run code"
          >

            {isRunning ? (

              <Loader2
                size={14}
                className="workspace-terminal-spinner"
              />

            ) : (

              <Play
                size={14}
                fill="currentColor"
              />

            )}


            <span>

              {isRunning
                ? "RUNNING"
                : "RUN"}

            </span>

          </button>


          <button
            type="button"
            className="workspace-terminal-icon-button"
            onClick={handleClear}
            disabled={isRunning}
            title="Clear terminal"
            aria-label="Clear terminal"
          >

            <RotateCcw size={15} />

          </button>


          <button
            type="button"
            className="workspace-terminal-icon-button"
            onClick={onClose}
            title="Close terminal"
            aria-label="Close terminal"
          >

            <X size={16} />

          </button>

        </div>

      </div>


      {/* OUTPUT */}

      <div
        className="workspace-terminal-output"
        ref={outputRef}
      >

        {isRunning ? (

          <div className="workspace-terminal-running">

            <Loader2
              size={18}
              className="workspace-terminal-spinner"
            />

            <span>
              Compiling and executing...
            </span>

          </div>

        ) : output ? (

          <pre>
            {output}
          </pre>

        ) : (

          <div className="workspace-terminal-empty">

            <Terminal size={28} />

            <p>
              Ready to execute code.
            </p>

            <span>

              {activeFile
                ? isSupported
                  ? `Ready to run ${activeFile.name}`
                  : `${activeFile.language} is not supported`
                : "Select a file to begin"}

            </span>

          </div>

        )}

      </div>


      {/* STANDARD INPUT */}

      <div className="workspace-terminal-input">


        <button
          type="button"
          className="workspace-terminal-input-toggle"
          onClick={() =>
            setIsInputOpen(
              (current) =>
                !current,
            )
          }
        >

          {isInputOpen ? (

            <ChevronDown size={15} />

          ) : (

            <ChevronUp size={15} />

          )}


          <span>
            STANDARD INPUT
          </span>


          {input.trim() && (

            <span className="workspace-terminal-input-badge">

              INPUT READY

            </span>

          )}

        </button>


        {isInputOpen && (

          <textarea
            className="workspace-terminal-input-area"
            value={input}
            onChange={(event) =>
              setInput(
                event.target.value,
              )
            }
            placeholder={
              "Enter program input here...\nExample:\n5\n10"
            }
            spellCheck={false}
            disabled={isRunning}
          />

        )}

      </div>


      {/* FOOTER */}

      <div className="workspace-terminal-footer">


        <div>


          {isRunning ? (

            <>

              <span className="workspace-terminal-status-dot workspace-terminal-status-running" />

              <span>
                EXECUTING
              </span>

            </>

          ) : status === "success" ? (

            <>

              <span className="workspace-terminal-status-dot workspace-terminal-status-ready" />

              <CircleCheck size={13} />

              <span>
                EXECUTED
              </span>

            </>

          ) : status === "error" ? (

            <>

              <span className="workspace-terminal-status-dot workspace-terminal-status-error" />

              <CircleAlert size={13} />

              <span>
                ERROR
              </span>

            </>

          ) : activeFile ? (

            isSupported ? (

              <>

                <span className="workspace-terminal-status-dot workspace-terminal-status-ready" />

                <CircleCheck size={13} />

                <span>
                  READY
                </span>

              </>

            ) : (

              <>

                <span className="workspace-terminal-status-dot workspace-terminal-status-error" />

                <CircleAlert size={13} />

                <span>
                  UNSUPPORTED
                </span>

              </>

            )

          ) : (

            <span>
              NO FILE SELECTED
            </span>

          )}

        </div>


        <div>

          {activeFile
            ? activeFile.language
            : "—"}

        </div>

      </div>

    </section>

  );

}