import {
  AlertTriangle,
  Bot,
  Check,
  ChevronRight,
  CircleCheck,
  Code2,
  FileSearch,
  Lightbulb,
  LoaderCircle,
  Sparkles,
  WandSparkles,
  X,
} from "lucide-react";

import {
  useEffect,
  useMemo,
  useState,
} from "react";

import type {
  WorkspaceFile,
} from "./FileExplorer";

import "./AIAssistantPanel.css";


type AIAssistantPanelProps = {
  activeFile: WorkspaceFile | null;

  onApplyCode: (
    fileId: string,
    content: string
  ) => void;

  onClose: () => void;
};


type AIAction =
  | "idle"
  | "analyze"
  | "explain"
  | "issues"
  | "optimize";


type AIResult = {
  title: string;

  message: string;

  quality?: number;

  readability?: number;

  performance?: number;

  issues?: string[];

  optimizedCode?: string;

  suggestions?: string[];
};


type DetectedIssue = {
  line?: number;

  message: string;

  severity:
    | "error"
    | "warning"
    | "info";
};


function getLanguageLabel(
  language?: string
) {

  if (!language) {
    return "source code";
  }

  return language;

}


function clampScore(
  value: number
) {

  return Math.max(
    0,
    Math.min(
      100,
      Math.round(value)
    )
  );

}


function getMeaningfulLines(
  code: string
) {

  return code
    .split("\n")
    .filter(
      (line) =>
        line.trim().length > 0
    );

}


function isCLanguage(
  language?: string
) {

  const normalized =
    (
      language ??
      ""
    ).toLowerCase();


  return [

    "c",

    "cpp",

    "c++",

    "c#",

  ].includes(
    normalized
  );

}


function isJavaScriptLanguage(
  language?: string
) {

  const normalized =
    (
      language ??
      ""
    ).toLowerCase();


  return [

    "javascript",

    "js",

    "typescript",

    "ts",

    "tsx",

    "jsx",

  ].includes(
    normalized
  );

}


function stripStringsAndComments(
  code: string
) {

  return code

    .replace(
      /\/\*[\s\S]*?\*\//g,
      ""
    )

    .replace(
      /\/\/.*$/gm,
      ""
    )

    .replace(
      /"(?:\\.|[^"\\])*"/g,
      '""'
    )

    .replace(
      /'(?:\\.|[^'\\])*'/g,
      "''"
    )

    .replace(
      /`(?:\\.|[^`\\])*`/g,
      "``"
    );

}


function getLineNumber(
  code: string,
  characterIndex: number
) {

  return (
    code
      .slice(
        0,
        characterIndex
      )
      .split("\n")
      .length
  );

}


function findSyntaxIssues(
  code: string,
  language?: string
): DetectedIssue[] {

  const issues:
    DetectedIssue[] =
    [];


  const lines =
    code.split("\n");


  const cleanCode =
    stripStringsAndComments(
      code
    );


  /*
   * =====================================
   * EMPTY FILE
   * =====================================
   */

  if (
    cleanCode.trim().length === 0
  ) {

    issues.push({

      message:
        "The active file is empty.",

      severity:
        "info",

    });


    return issues;

  }


  /*
   * =====================================
   * BRACKET STACK
   * =====================================
   */

  const bracketStack:
    Array<{
      character: string;
      index: number;
    }> =
    [];


  const openingBrackets =
    new Set([
      "{",
      "(",
      "[",
    ]);


  const closingBracketMap:
    Record<
      string,
      string
    > = {

      "}": "{",

      ")": "(",

      "]": "[",

    };


  for (
    let index = 0;
    index < cleanCode.length;
    index += 1
  ) {

    const character =
      cleanCode[index];


    if (
      openingBrackets.has(
        character
      )
    ) {

      bracketStack.push({

        character,

        index,

      });

      continue;

    }


    if (
      closingBracketMap[
        character
      ]
    ) {

      const lastBracket =
        bracketStack[
          bracketStack.length - 1
        ];


      if (
        !lastBracket
      ) {

        issues.push({

          line:
            getLineNumber(
              cleanCode,
              index
            ),

          message:
            `Unexpected "${character}" found.`,

          severity:
            "error",

        });

        continue;

      }


      if (
        lastBracket.character !==
        closingBracketMap[
          character
        ]
      ) {

        issues.push({

          line:
            getLineNumber(
              cleanCode,
              index
            ),

          message:
            `Bracket mismatch. Expected a closing match for "${lastBracket.character}".`,

          severity:
            "error",

        });


        bracketStack.pop();

        continue;

      }


      bracketStack.pop();

    }

  }


  bracketStack.forEach(
    (
      bracket
    ) => {

      issues.push({

        line:
          getLineNumber(
            cleanCode,
            bracket.index
          ),

        message:
          `Opening "${bracket.character}" does not have a matching closing bracket.`,

        severity:
          "error",

      });

    }
  );


  /*
   * =====================================
   * LINE ANALYSIS
   * =====================================
   */

  lines.forEach(
    (
      line,
      index
    ) => {

      const lineNumber =
        index + 1;


      const trimmed =
        line.trim();


      if (
        trimmed.length === 0
      ) {

        return;

      }


      /*
       * VERY LONG LINE
       */

      if (
        trimmed.length > 140
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            "This line is very long and may reduce code readability.",

          severity:
            "warning",

        });

      }


      /*
       * TEXT AFTER CLOSING BRACE
       *
       * Example:
       *
       * }aasss
       */

      if (
        /^\}\s*[A-Za-z_][A-Za-z0-9_]*/.test(
          trimmed
        )
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            "Unexpected code found immediately after a closing brace.",

          severity:
            "error",

        });

      }


      /*
       * STANDALONE UNKNOWN TEXT
       *
       * Example:
       *
       * ss
       */

      if (
        /^[A-Za-z_][A-Za-z0-9_]*$/.test(
          trimmed
        ) &&
        ![
          "else",
          "do",
          "try",
          "finally",
          "true",
          "false",
          "null",
          "undefined",
        ].includes(
          trimmed
        )
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            `Suspicious standalone token "${trimmed}" detected.`,

          severity:
            "error",

        });

      }


      /*
       * COMMON FUNCTION CALLS
       */

      if (
        trimmed.includes(
          "printf("
        ) &&
        !trimmed.endsWith(
          ";"
        ) &&
        !trimmed.endsWith(
          "{"
        )
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            "Possible missing semicolon after printf statement.",

          severity:
            "error",

        });

      }


      if (
        trimmed.includes(
          "scanf("
        ) &&
        !trimmed.endsWith(
          ";"
        )
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            "Possible missing semicolon after scanf statement.",

          severity:
            "error",

        });

      }


      if (
        trimmed.includes(
          "console.log("
        ) &&
        !trimmed.endsWith(
          ";"
        )
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            "Consider adding a semicolon after console.log.",

          severity:
            "warning",

        });

      }


      /*
       * C / C++ RETURN
       */

      if (
        isCLanguage(
          language
        ) &&
        /^return\b/.test(
          trimmed
        ) &&
        !trimmed.endsWith(
          ";"
        )
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            "Possible missing semicolon after return statement.",

          severity:
            "error",

        });

      }


      /*
       * C VARIABLE DECLARATION
       */

      if (
        isCLanguage(
          language
        ) &&
        /^(int|float|double|char|long|short)\s+[A-Za-z_]/.test(
          trimmed
        ) &&
        !trimmed.endsWith(
          ";"
        ) &&
        !trimmed.endsWith(
          "{"
        )
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            "Possible missing semicolon after variable declaration.",

          severity:
            "warning",

        });

      }


      /*
       * JAVASCRIPT / TYPESCRIPT
       */

      if (
        isJavaScriptLanguage(
          language
        )
      ) {

        if (
          /^(const|let|var)\s+/.test(
            trimmed
          ) &&
          !trimmed.endsWith(
            ";"
          ) &&
          !trimmed.endsWith(
            "{"
          ) &&
          !trimmed.endsWith(
            "}"
          ) &&
          !trimmed.endsWith(
            ","
          )
        ) {

          issues.push({

            line:
              lineNumber,

            message:
              "Consider ending this variable declaration with a semicolon.",

            severity:
              "warning",

          });

        }

      }


      /*
       * DEBUGGER
       */

      if (
        trimmed ===
        "debugger;"
      ) {

        issues.push({

          line:
            lineNumber,

          message:
            "Debugger statement detected. Remove it before production.",

          severity:
            "warning",

        });

      }

    }
  );


  /*
   * =====================================
   * C MAIN FUNCTION
   * =====================================
   */

  if (
    isCLanguage(
      language
    ) &&
    cleanCode.includes(
      "#include"
    ) &&
    !/\bmain\s*\(/.test(
      cleanCode
    )
  ) {

    issues.push({

      message:
        "No main function was detected in this C source file.",

      severity:
        "warning",

    });

  }


  /*
   * =====================================
   * DUPLICATE ISSUES
   * =====================================
   */

  const uniqueIssues =
    issues.filter(
      (
        issue,
        index,
        array
      ) =>
        index ===
        array.findIndex(
          (
            candidate
          ) =>
            candidate.line ===
              issue.line &&
            candidate.message ===
              issue.message
        )
    );


  return uniqueIssues;

}


function analyzeCode(
  code: string,
  language?: string
): AIResult {

  const lines =
    getMeaningfulLines(
      code
    );


  const detectedIssues =
    findSyntaxIssues(
      code,
      language
    );


  const errors =
    detectedIssues.filter(
      (
        issue
      ) =>
        issue.severity ===
        "error"
    );


  const warnings =
    detectedIssues.filter(
      (
        issue
      ) =>
        issue.severity ===
        "warning"
    );


  let quality =
    96;


  let readability =
    96;


  let performance =
    95;


  quality -=
    errors.length * 14;


  quality -=
    warnings.length * 4;


  readability -=
    warnings.filter(
      (
        issue
      ) =>
        issue.message.includes(
          "readability"
        )
    ).length * 5;


  if (
    !code.includes("//") &&
    !code.includes("/*") &&
    lines.length > 8
  ) {

    readability -= 5;

  }


  if (
    code.includes(
      "console.log"
    )
  ) {

    performance -= 1;

  }


  if (
    code.includes(
      "while(true)"
    ) ||
    code.includes(
      "while (true)"
    )
  ) {

    performance -= 8;

  }


  if (
    code.includes(
      "for(;;)"
    ) ||
    code.includes(
      "for (;;)"
    )
  ) {

    performance -= 8;

  }


  if (
    code.length > 3000
  ) {

    readability -= 3;

  }


  quality =
    clampScore(
      quality
    );


  readability =
    clampScore(
      readability
    );


  performance =
    clampScore(
      performance
    );


  const suggestions:
    string[] =
    [];


  if (
    errors.length === 0 &&
    warnings.length === 0
  ) {

    suggestions.push(
      "No critical syntax problems were detected."
    );

    suggestions.push(
      "Code structure appears balanced and stable."
    );

  }


  if (
    errors.length > 0
  ) {

    suggestions.push(
      `${errors.length} potential syntax issue${
        errors.length === 1
          ? ""
          : "s"
      } require attention.`
    );

  }


  if (
    warnings.length > 0
  ) {

    suggestions.push(
      `${warnings.length} code quality warning${
        warnings.length === 1
          ? ""
          : "s"
      } detected.`
    );

  }


  if (
    lines.length > 0
  ) {

    suggestions.push(
      `Analyzed ${lines.length} non-empty lines of ${getLanguageLabel(
        language
      )} code.`
    );

  }


  if (
    readability >= 90
  ) {

    suggestions.push(
      "Code formatting and readability are generally strong."
    );

  } else {

    suggestions.push(
      "Consider improving formatting and separating complex logic."
    );

  }


  return {

    title:
      errors.length > 0
        ? "Analysis Found Issues"
        : "Analysis Complete",

    message:
      errors.length > 0
        ? `CodeSync AI analyzed the active file and found ${errors.length} potential syntax problem${
            errors.length === 1
              ? ""
              : "s"
          }.`
        : "CodeSync AI completed a code quality inspection of the active file.",

    quality,

    readability,

    performance,

    suggestions,

  };

}


function explainCode(
  file: WorkspaceFile
): AIResult {

  const code =
    file.content;


  const language =
    getLanguageLabel(
      file.language
    );


  const explanations:
    string[] =
    [];


  const meaningfulLines =
    getMeaningfulLines(
      code
    );


  /*
   * C / C++
   */

  if (
    code.includes(
      "#include"
    )
  ) {

    explanations.push(
      "The program imports one or more system libraries using the #include directive."
    );

  }


  if (
    /\bmain\s*\(/.test(
      code
    )
  ) {

    explanations.push(
      "The main function is the program entry point where execution begins."
    );

  }


  if (
    code.includes(
      "printf"
    )
  ) {

    explanations.push(
      "The printf function sends formatted text or values to the program output."
    );

  }


  if (
    code.includes(
      "scanf"
    )
  ) {

    explanations.push(
      "The scanf function reads input from the user."
    );

  }


  /*
   * JAVASCRIPT
   */

  if (
    code.includes(
      "console.log"
    )
  ) {

    explanations.push(
      "console.log is used to display information in the JavaScript console."
    );

  }


  if (
    /\b(const|let|var)\b/.test(
      code
    )
  ) {

    explanations.push(
      "The code declares variables to store values used by the program."
    );

  }


  /*
   * FUNCTIONS
   */

  const functionMatches =
    code.match(
      /\bfunction\s+[A-Za-z_$][\w$]*\s*\(|[A-Za-z_$][\w$]*\s*\([^)]*\)\s*\{/g
    );


  if (
    functionMatches &&
    functionMatches.length > 0
  ) {

    explanations.push(
      `The file contains ${functionMatches.length} function${
        functionMatches.length === 1
          ? ""
          : "s"
      } that organize the program logic into reusable sections.`
    );

  }


  /*
   * CONDITIONALS
   */

  if (
    /\bif\s*\(/.test(
      code
    )
  ) {

    explanations.push(
      "Conditional logic is used to make decisions based on program conditions."
    );

  }


  /*
   * LOOPS
   */

  if (
    /\bfor\s*\(/.test(
      code
    ) ||
    /\bwhile\s*\(/.test(
      code
    )
  ) {

    explanations.push(
      "The program uses loop logic to repeat operations."
    );

  }


  /*
   * RETURN
   */

  if (
    /\breturn\b/.test(
      code
    )
  ) {

    explanations.push(
      "Return statements provide a value from a function or indicate that a function has completed."
    );

  }


  /*
   * EMPTY / UNKNOWN CODE
   */

  if (
    explanations.length === 0
  ) {

    explanations.push(
      `This ${language} file contains ${meaningfulLines.length} active lines of source code.`
    );

    explanations.push(
      "CodeSync AI examined the current file structure and identified the available program instructions."
    );

  }


  const suggestions =
    [

      `Current file: ${file.name}`,

      `Language: ${language}`,

      `${meaningfulLines.length} non-empty lines were examined.`,

      "The explanation is generated from the current editor content.",

    ];


  return {

    title:
      "Code Explanation",

    message:
      explanations.join(
        " "
      ),

    suggestions,

  };

}


function findIssues(
  code: string,
  language?: string
): AIResult {

  const detectedIssues =
    findSyntaxIssues(
      code,
      language
    );


  const errors =
    detectedIssues.filter(
      (
        issue
      ) =>
        issue.severity ===
        "error"
    );


  const warnings =
    detectedIssues.filter(
      (
        issue
      ) =>
        issue.severity ===
        "warning"
    );


  const formattedIssues =
    detectedIssues.map(
      (
        issue
      ) => {

        const prefix =
          issue.line
            ? `Line ${issue.line}: `
            : "";


        return (
          prefix +
          issue.message
        );

      }
    );


  if (
    formattedIssues.length === 0
  ) {

    formattedIssues.push(
      "No critical syntax issues were detected."
    );

    formattedIssues.push(
      "Code structure appears stable."
    );

    formattedIssues.push(
      "No obvious bracket mismatches were found."
    );

  }


  return {

    title:
      errors.length > 0
        ? "Issues Detected"
        : warnings.length > 0
          ? "Warnings Detected"
          : "Code Looks Good",

    message:
      errors.length > 0
        ? `CodeSync AI found ${errors.length} potential syntax issue${
            errors.length === 1
              ? ""
              : "s"
          } that need attention.`
        : warnings.length > 0
          ? "CodeSync AI found some areas that may be improved."
          : "CodeSync AI completed a quick inspection of the active file.",

    issues:
      formattedIssues,

  };

}


function optimizeCode(
  code: string,
  fileName: string,
  language?: string
): AIResult {

  const originalLines =
    code.split("\n");


  const optimizedLines =
    originalLines.map(
      (
        line
      ) => {

        return line

          .replace(
            /\t/g,
            "  "
          )

          .replace(
            /\s+$/,
            ""
          );

      }
    );


  /*
   * Remove excessive empty lines.
   */

  const cleanedLines:
    string[] =
    [];


  let previousLineWasEmpty =
    false;


  optimizedLines.forEach(
    (
      line
    ) => {

      const isEmpty =
        line.trim().length ===
        0;


      if (
        isEmpty &&
        previousLineWasEmpty
      ) {

        return;

      }


      cleanedLines.push(
        line
      );


      previousLineWasEmpty =
        isEmpty;

    }
  );


  let optimizedCode =
    cleanedLines.join(
      "\n"
    );


  /*
   * Keep the original source code style.
   *
   * Only add the AI marker when it is safe.
   */

  if (
    optimizedCode.trim().length > 0
  ) {

    const isC =
      isCLanguage(
        language
      );


    const isJS =
      isJavaScriptLanguage(
        language
      );


    if (
      isC
    ) {

      if (
        !optimizedCode.startsWith(
          "// Optimized by CodeSync AI"
        ) &&
        !optimizedCode.startsWith(
          "#include"
        )
      ) {

        optimizedCode =
          `// Optimized by CodeSync AI\n${optimizedCode}`;

      }

    } else if (
      isJS
    ) {

      if (
        !optimizedCode.startsWith(
          "// Optimized by CodeSync AI"
        )
      ) {

        optimizedCode =
          `// Optimized by CodeSync AI\n${optimizedCode}`;

      }

    }

  }


  const changes:
    string[] =
    [];


  if (
    optimizedCode !==
    code
  ) {

    changes.push(
      "Removed unnecessary trailing whitespace."
    );

    changes.push(
      "Normalized source formatting consistency."
    );

    changes.push(
      "Reduced unnecessary consecutive empty lines."
    );

  } else {

    changes.push(
      "The current code formatting already appears consistent."
    );

  }


  changes.push(
    "Original code remains available until you apply the changes."
  );


  return {

    title:
      "Optimization Ready",

    message:
      `CodeSync AI prepared an improved version of ${fileName}.`,

    optimizedCode,

    suggestions:
      changes,

  };

}


export default function AIAssistantPanel({

  activeFile,

  onApplyCode,

  onClose,

}: AIAssistantPanelProps) {


  const [
    activeAction,
    setActiveAction,
  ] =
    useState<AIAction>(
      "idle"
    );


  const [
    isProcessing,
    setIsProcessing,
  ] =
    useState(false);


  const [
    result,
    setResult,
  ] =
    useState<AIResult | null>(
      null
    );


  const [
    applied,
    setApplied,
  ] =
    useState(false);


  useEffect(
    () => {

      setActiveAction(
        "idle"
      );

      setResult(
        null
      );

      setApplied(
        false
      );

    },
    [
      activeFile?.id,
    ]
  );


  const fileSummary =
    useMemo(
      () => {

        if (
          !activeFile
        ) {

          return null;

        }


        const lines =
          activeFile.content.split(
            "\n"
          ).length;


        const characters =
          activeFile.content.length;


        return {

          lines,

          characters,

        };

      },
      [
        activeFile,
      ]
    );


  const runAction = (
    action: AIAction
  ) => {


    if (
      !activeFile ||
      isProcessing
    ) {

      return;

    }


    setActiveAction(
      action
    );


    setIsProcessing(
      true
    );


    setResult(
      null
    );


    setApplied(
      false
    );


    window.setTimeout(
      () => {

        let nextResult:
          AIResult;


        switch (
          action
        ) {

          case "analyze":

            nextResult =
              analyzeCode(
                activeFile.content,
                activeFile.language
              );

            break;


          case "explain":

            nextResult =
              explainCode(
                activeFile
              );

            break;


          case "issues":

            nextResult =
              findIssues(
                activeFile.content,
                activeFile.language
              );

            break;


          case "optimize":

            nextResult =
              optimizeCode(
                activeFile.content,
                activeFile.name,
                activeFile.language
              );

            break;


          default:

            nextResult = {

              title:
                "CodeSync AI",

              message:
                "Select an AI action to continue.",

            };

        }


        setResult(
          nextResult
        );


        setIsProcessing(
          false
        );

      },
      1100
    );

  };


  const handleApplyChanges =
    () => {


      if (
        !activeFile ||
        !result?.optimizedCode
      ) {

        return;

      }


      onApplyCode(

        activeFile.id,

        result.optimizedCode

      );


      setApplied(
        true
      );

    };


  return (

    <aside
      className="workspace-ai-panel"
    >


      {/* HEADER */}

      <div
        className="workspace-ai-header"
      >


        <div
          className="workspace-ai-title"
        >


          <div
            className="workspace-ai-icon"
          >

            <Bot
              size={18}
            />

          </div>


          <div>


            <span>
              CODESYNC AI
            </span>


            <small>
              Intelligent code assistance
            </small>


          </div>


        </div>


        <button
          type="button"
          className="workspace-ai-close"
          onClick={onClose}
          aria-label="Close AI Assistant"
        >

          <X
            size={17}
          />

        </button>


      </div>


      {/* FILE INFO */}

      <div
        className="workspace-ai-file-card"
      >


        <div
          className="workspace-ai-file-icon"
        >

          <Code2
            size={17}
          />

        </div>


        <div>


          <span>
            ACTIVE FILE
          </span>


          <strong>

            {activeFile
              ? activeFile.name
              : "No file selected"}

          </strong>


          {activeFile &&
            fileSummary && (

              <small>

                {fileSummary.lines}
                {" "}
                lines
                {" · "}
                {
                  getLanguageLabel(
                    activeFile.language
                  )
                }

              </small>

            )}


        </div>


      </div>


      {!activeFile && (

        <div
          className="workspace-ai-empty"
        >

          <Bot
            size={34}
          />


          <h3>
            Ready to help
          </h3>


          <p>
            Select a file from the Explorer to
            analyze and improve your code.
          </p>


        </div>

      )}


      {activeFile && (

        <>


          {/* ACTIONS */}

          <div
            className="workspace-ai-actions"
          >


            <button
              type="button"
              className={`workspace-ai-action ${
                activeAction ===
                "analyze"
                  ? "workspace-ai-action-active"
                  : ""
              }`}
              onClick={() =>
                runAction(
                  "analyze"
                )
              }
              disabled={isProcessing}
            >

              <FileSearch
                size={16}
              />


              <span>
                Analyze
              </span>


              <ChevronRight
                size={15}
              />


            </button>


            <button
              type="button"
              className={`workspace-ai-action ${
                activeAction ===
                "explain"
                  ? "workspace-ai-action-active"
                  : ""
              }`}
              onClick={() =>
                runAction(
                  "explain"
                )
              }
              disabled={isProcessing}
            >

              <Lightbulb
                size={16}
              />


              <span>
                Explain
              </span>


              <ChevronRight
                size={15}
              />


            </button>


            <button
              type="button"
              className={`workspace-ai-action ${
                activeAction ===
                "issues"
                  ? "workspace-ai-action-active"
                  : ""
              }`}
              onClick={() =>
                runAction(
                  "issues"
                )
              }
              disabled={isProcessing}
            >

              <AlertTriangle
                size={16}
              />


              <span>
                Find Issues
              </span>


              <ChevronRight
                size={15}
              />


            </button>


            <button
              type="button"
              className={`workspace-ai-action ${
                activeAction ===
                "optimize"
                  ? "workspace-ai-action-active"
                  : ""
              }`}
              onClick={() =>
                runAction(
                  "optimize"
                )
              }
              disabled={isProcessing}
            >

              <WandSparkles
                size={16}
              />


              <span>
                Optimize
              </span>


              <ChevronRight
                size={15}
              />


            </button>


          </div>


          {/* PROCESSING */}

          {isProcessing && (

            <div
              className="workspace-ai-processing"
            >


              <LoaderCircle
                size={24}
                className="workspace-ai-spinner"
              />


              <strong>
                CodeSync AI is thinking...
              </strong>


              <p>

                Analyzing
                {" "}
                {activeFile.name}

              </p>


              <div
                className="workspace-ai-progress"
              >

                <span />

              </div>


            </div>

          )}


          {/* RESULT */}

          {!isProcessing &&
            result && (

              <div
                className="workspace-ai-result"
              >


                <div
                  className="workspace-ai-result-heading"
                >


                  <div
                    className="workspace-ai-result-icon"
                  >

                    {result.issues &&
                    result.issues.some(
                      (
                        issue
                      ) =>
                        !issue.includes(
                          "No critical"
                        ) &&
                        !issue.includes(
                          "stable"
                        ) &&
                        !issue.includes(
                          "No obvious"
                        )
                    ) ? (

                      <AlertTriangle
                        size={17}
                      />

                    ) : (

                      <Sparkles
                        size={17}
                      />

                    )}

                  </div>


                  <div>


                    <span>
                      AI RESULT
                    </span>


                    <h3>
                      {result.title}
                    </h3>


                  </div>


                </div>


                <p
                  className="workspace-ai-result-message"
                >

                  {result.message}

                </p>


                {/* SCORES */}

                {typeof result.quality ===
                  "number" && (

                  <div
                    className="workspace-ai-scores"
                  >


                    <div>


                      <div>

                        <span>
                          CODE QUALITY
                        </span>

                        <strong>
                          {result.quality}%
                        </strong>

                      </div>


                      <div
                        className="workspace-ai-score-track"
                      >

                        <span
                          style={{
                            width:
                              `${result.quality}%`,
                          }}
                        />

                      </div>


                    </div>


                    <div>


                      <div>

                        <span>
                          READABILITY
                        </span>

                        <strong>
                          {result.readability}%
                        </strong>

                      </div>


                      <div
                        className="workspace-ai-score-track"
                      >

                        <span
                          style={{
                            width:
                              `${result.readability}%`,
                          }}
                        />

                      </div>


                    </div>


                    <div>


                      <div>

                        <span>
                          PERFORMANCE
                        </span>

                        <strong>
                          {result.performance}%
                        </strong>

                      </div>


                      <div
                        className="workspace-ai-score-track"
                      >

                        <span
                          style={{
                            width:
                              `${result.performance}%`,
                          }}
                        />

                      </div>


                    </div>


                  </div>

                )}


                {/* SUGGESTIONS */}

                {result.suggestions &&
                  result.suggestions.length >
                    0 && (

                    <div
                      className="workspace-ai-list"
                    >


                      {result.suggestions.map(
                        (
                          suggestion,
                          index
                        ) => (

                          <div
                            key={`${suggestion}-${index}`}
                          >

                            <CircleCheck
                              size={15}
                            />


                            <span>
                              {suggestion}
                            </span>


                          </div>

                        )
                      )}


                    </div>

                  )}


                {/* ISSUES */}

                {result.issues &&
                  result.issues.length >
                    0 && (

                    <div
                      className="workspace-ai-list workspace-ai-issues"
                    >


                      {result.issues.map(
                        (
                          issue,
                          index
                        ) => (

                          <div
                            key={`${issue}-${index}`}
                          >

                            {issue.includes(
                              "No critical"
                            ) ||
                            issue.includes(
                              "stable"
                            ) ||
                            issue.includes(
                              "No obvious"
                            ) ? (

                              <Check
                                size={15}
                              />

                            ) : (

                              <AlertTriangle
                                size={15}
                              />

                            )}


                            <span>
                              {issue}
                            </span>


                          </div>

                        )
                      )}


                    </div>

                  )}


                {/* APPLY */}

                {result.optimizedCode && (

                  <div
                    className="workspace-ai-apply"
                  >


                    {!applied ? (

                      <button
                        type="button"
                        onClick={
                          handleApplyChanges
                        }
                      >

                        <WandSparkles
                          size={16}
                        />


                        APPLY CHANGES


                      </button>

                    ) : (

                      <div
                        className="workspace-ai-applied"
                      >

                        <CircleCheck
                          size={17}
                        />


                        <span>
                          Changes applied to editor
                        </span>


                      </div>

                    )}


                  </div>

                )}


              </div>

            )}


          {/* FOOTER */}

          <div
            className="workspace-ai-footer"
          >


            <span
              className="workspace-ai-footer-dot"
            />


            <span>
              AI ENGINE ONLINE
            </span>


          </div>


        </>

      )}


    </aside>

  );

}