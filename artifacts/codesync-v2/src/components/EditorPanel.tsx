import {
  useCallback,
  useEffect,
  useRef,
} from "react";

import {
  Code2,
  X,
} from "lucide-react";

import Editor, {
  type Monaco,
  type OnMount,
} from "@monaco-editor/react";

import type {
  WorkspaceFile,
} from "./FileExplorer";


export type RemoteCursor = {
  userId: string;
  name: string;
  username: string;
  fileId: string;
  lineNumber: number;
  column: number;
};


type EditorPanelProps = {
  files: WorkspaceFile[];

  activeFileId: string | null;

  openFileIds: string[];

  remoteCursors: RemoteCursor[];

  onSelectFile: (
    fileId: string
  ) => void;

  onCloseFile: (
    fileId: string
  ) => void;

  onChangeFile: (
    fileId: string,
    content: string
  ) => void;

  onCursorPositionChange: (
    fileId: string,
    lineNumber: number,
    column: number
  ) => void;

  onCursorLeave: (
    fileId: string
  ) => void;
};


const CURSOR_COLORS = [
  "remote-cursor-blue",
  "remote-cursor-green",
  "remote-cursor-purple",
  "remote-cursor-orange",
  "remote-cursor-pink",
  "remote-cursor-yellow",
];


function getMonacoLanguage(
  language: string
) {
  switch (
    language.toLowerCase()
  ) {
    case "typescript":
      return "typescript";

    case "javascript":
      return "javascript";

    case "json":
      return "json";

    case "markdown":
      return "markdown";

    case "html":
      return "html";

    case "css":
      return "css";

    case "scss":
      return "scss";

    case "python":
      return "python";

    case "java":
      return "java";

    case "c++":
      return "cpp";

    case "c":
      return "c";

    case "go":
      return "go";

    case "rust":
      return "rust";

    case "php":
      return "php";

    case "sql":
      return "sql";

    case "yaml":
      return "yaml";

    default:
      return "plaintext";
  }
}


export default function EditorPanel({
  files,
  activeFileId,
  openFileIds,
  remoteCursors,
  onSelectFile,
  onCloseFile,
  onChangeFile,
  onCursorPositionChange,
  onCursorLeave,
}: EditorPanelProps) {

  const editorRef =
    useRef<
      Parameters<OnMount>[0] | null
    >(null);


  const monacoRef =
    useRef<Monaco | null>(
      null
    );


  const activeFileIdRef =
    useRef<string | null>(
      activeFileId
    );


  const onCursorPositionChangeRef =
    useRef(
      onCursorPositionChange
    );


  const decorationCollectionRef =
    useRef<
      ReturnType<
        Parameters<
          OnMount
        >[0]["createDecorationsCollection"]
      > | null
    >(null);


  const remoteCursorsRef =
    useRef<RemoteCursor[]>(
      remoteCursors
    );


  /*
   * KEEP REFS UPDATED
   */
  useEffect(() => {
    activeFileIdRef.current =
      activeFileId;
  }, [
    activeFileId,
  ]);


  useEffect(() => {
    onCursorPositionChangeRef.current =
      onCursorPositionChange;
  }, [
    onCursorPositionChange,
  ]);


  useEffect(() => {
    remoteCursorsRef.current =
      remoteCursors;
  }, [
    remoteCursors,
  ]);


  /*
   * ACTIVE FILE
   */
  const activeFile =
    files.find(
      (file) =>
        file.id === activeFileId
    ) ?? null;


  /*
   * OPEN FILES
   */
  const openFiles =
    openFileIds
      .map(
        (fileId) =>
          files.find(
            (file) =>
              file.id === fileId
          )
      )
      .filter(
        (
          file
        ): file is WorkspaceFile =>
          Boolean(file)
      );


  /*
   * UPDATE REMOTE CURSORS
   */
  const updateRemoteCursors =
    useCallback(() => {

      const editor =
        editorRef.current;


      const monaco =
        monacoRef.current;


      const decorations =
        decorationCollectionRef.current;


      const currentActiveFileId =
        activeFileIdRef.current;


      if (
        !editor ||
        !monaco ||
        !decorations
      ) {
        return;
      }


      if (
        !currentActiveFileId
      ) {
        decorations.clear();

        return;
      }


      const model =
        editor.getModel();


      if (!model) {
        decorations.clear();

        return;
      }


      const activeCursors =
        remoteCursorsRef.current.filter(
          (cursor) =>
            cursor.fileId ===
            currentActiveFileId
        );


      const decorationsData =
        activeCursors.map(
          (
            cursor,
            index
          ) => {

            const colorClass =
              CURSOR_COLORS[
                index %
                CURSOR_COLORS.length
              ];


            const maxLineNumber =
              model.getLineCount();


            const lineNumber =
              Math.min(
                Math.max(
                  cursor.lineNumber,
                  1
                ),
                maxLineNumber
              );


            const maxColumn =
              model.getLineMaxColumn(
                lineNumber
              );


            const column =
              Math.min(
                Math.max(
                  cursor.column,
                  1
                ),
                maxColumn
              );


            return {
              range:
                new monaco.Range(
                  lineNumber,
                  column,
                  lineNumber,
                  column
                ),

              options: {

                before: {
                  content: "\u200b",

                  inlineClassName:
                    `remote-cursor ${colorClass}`,
                },

                hoverMessage: {
                  value:
                    `**${cursor.name}**\n\n@${cursor.username}`,
                },

                description:
                  `Remote cursor for ${cursor.name}`,
              },
            };
          }
        );


      decorations.set(
        decorationsData
      );

    }, []);


  /*
   * REDRAW REMOTE CURSORS
   */
  useEffect(() => {

    requestAnimationFrame(
      () => {
        updateRemoteCursors();
      }
    );

  }, [
    activeFileId,
    remoteCursors,
    updateRemoteCursors,
  ]);


  /*
   * MONACO THEME
   */
  const handleEditorWillMount = (
    monaco: Monaco
  ) => {

    monaco.editor.defineTheme(
      "codesync-dark",
      {
        base: "vs-dark",

        inherit: true,

        rules: [
          {
            token: "comment",
            foreground: "6A7485",
          },

          {
            token: "keyword",
            foreground: "7DB4E8",
          },

          {
            token: "string",
            foreground: "D8A58A",
          },

          {
            token: "number",
            foreground: "8BC6B0",
          },

          {
            token: "type",
            foreground: "C9A8E8",
          },

          {
            token: "function",
            foreground: "A8C7E8",
          },
        ],

        colors: {

          "editor.background":
            "#0B0F19",

          "editor.foreground":
            "#C9D1D9",

          "editorLineNumber.foreground":
            "#4F5B6B",

          "editorLineNumber.activeForeground":
            "#A8B4C5",

          "editorCursor.foreground":
            "#7DB4E8",

          "editor.lineHighlightBackground":
            "#111827",

          "editor.selectionBackground":
            "#243B5A",

          "editor.inactiveSelectionBackground":
            "#1A2A40",

          "editorIndentGuide.background1":
            "#1B2533",

          "editorIndentGuide.activeBackground1":
            "#344154",

          "editorWidget.background":
            "#111827",

          "editorWidget.border":
            "#2A3546",

          "editorSuggestWidget.background":
            "#111827",

          "editorSuggestWidget.border":
            "#2A3546",

          "editorSuggestWidget.selectedBackground":
            "#1D4A6D",

          "editorHoverWidget.background":
            "#111827",

          "editorHoverWidget.border":
            "#2A3546",

          "scrollbarSlider.background":
            "#33415580",

          "scrollbarSlider.hoverBackground":
            "#475569AA",

          "scrollbarSlider.activeBackground":
            "#64748BCC",
        },
      }
    );

  };


  /*
   * MONACO MOUNT
   */
  const handleEditorMount: OnMount = (
    editor,
    monaco
  ) => {

    editorRef.current =
      editor;


    monacoRef.current =
      monaco;


    decorationCollectionRef.current =
      editor.createDecorationsCollection();


    editor.onDidChangeCursorPosition(
      (event) => {

        const currentFileId =
          activeFileIdRef.current;


        if (!currentFileId) {
          return;
        }


        onCursorPositionChangeRef.current(
          currentFileId,
          event.position.lineNumber,
          event.position.column
        );

      }
    );


    requestAnimationFrame(
      () => {
        updateRemoteCursors();
      }
    );

  };


  /*
   * REMOVE CURSOR
   * WHEN FILE CHANGES
   */
  useEffect(() => {

    const currentFileId =
      activeFileId;


    return () => {

      if (currentFileId) {

        onCursorLeave(
          currentFileId
        );

      }

    };

  }, [
    activeFileId,
    onCursorLeave,
  ]);


  /*
   * EMPTY STATE
   */
  if (!activeFile) {

    return (
      <section className="workspace-editor">

        <div className="workspace-editor-empty">

          <Code2 size={40} />

          <h2>
            No file selected
          </h2>

          <p>
            Select a file from the
            Explorer to start coding.
          </p>

        </div>

      </section>
    );

  }


  return (

    <section className="workspace-editor">


      {/* EDITOR TABS */}

      <div className="workspace-tabs">

        {openFiles.map(
          (file) => (

            <div
              key={file.id}
              className={
                `workspace-tab ${
                  file.id === activeFile.id
                    ? "workspace-tab-active"
                    : ""
                }`
              }
            >

              <button
                type="button"
                className="workspace-tab-name"
                onClick={() =>
                  onSelectFile(
                    file.id
                  )
                }
              >

                <span className="workspace-tab-dot" />

                <span>
                  {file.name}
                </span>

              </button>


              <button
                type="button"
                className="workspace-tab-close"
                onClick={(event) => {

                  event.stopPropagation();

                  onCloseFile(
                    file.id
                  );

                }}
                aria-label={
                  `Close ${file.name}`
                }
              >

                <X size={14} />

              </button>

            </div>

          )
        )}

      </div>


      {/* EDITOR HEADER */}

      <div className="workspace-editor-header">

        <div className="workspace-editor-file">

          <Code2 size={15} />

          <span>
            {activeFile.path}
          </span>

        </div>


        <div className="workspace-editor-actions">

          <span className="workspace-language">
            {activeFile.language}
          </span>

        </div>

      </div>


      {/* MONACO EDITOR */}

      <div className="workspace-code-area">

        <Editor
          key={activeFile.id}
          height="100%"
          width="100%"
          language={
            getMonacoLanguage(
              activeFile.language
            )
          }
          value={
            activeFile.content
          }
          theme="codesync-dark"
          beforeMount={
            handleEditorWillMount
          }
          onMount={
            handleEditorMount
          }
          onChange={(value) =>
            onChangeFile(
              activeFile.id,
              value ?? ""
            )
          }
          options={{

            automaticLayout:
              true,

            fontSize:
              15,

            fontFamily:
              '"JetBrains Mono", "Fira Code", "SFMono-Regular", Consolas, monospace',

            lineHeight:
              24,

            minimap: {
              enabled: false,
            },

            padding: {
              top: 18,
              bottom: 18,
            },

            scrollBeyondLastLine:
              false,

            smoothScrolling:
              true,

            cursorBlinking:
              "smooth",

            cursorSmoothCaretAnimation:
              "on",

            renderLineHighlight:
              "all",

            roundedSelection:
              true,

            wordWrap:
              "off",

            tabSize:
              2,

            insertSpaces:
              true,

            detectIndentation:
              true,

            folding:
              true,

            foldingHighlight:
              true,

            lineNumbers:
              "on",

            lineNumbersMinChars:
              3,

            glyphMargin:
              false,

            renderWhitespace:
              "selection",

            bracketPairColorization: {
              enabled: true,
            },

            guides: {
              indentation: true,
              bracketPairs: true,
            },

            suggest: {
              showKeywords: true,
              showSnippets: true,
            },

            quickSuggestions: {
              other: true,
              comments: false,
              strings: false,
            },

            suggestOnTriggerCharacters:
              true,

            acceptSuggestionOnEnter:
              "on",

            scrollbar: {
              vertical: "auto",
              horizontal: "auto",
              verticalScrollbarSize:
                10,
              horizontalScrollbarSize:
                10,
            },

            overviewRulerBorder:
              false,

            hideCursorInOverviewRuler:
              true,

            contextmenu:
              true,

            readOnly:
              false,

          }}
        />

      </div>


      {/* STATUS BAR */}

      <div className="workspace-editor-status">

        <div>

          <span className="workspace-status-dot workspace-status-dot-green" />

          <span>
            READY
          </span>

        </div>


        <div>
          UTF-8 · {activeFile.language}
        </div>

      </div>

    </section>

  );

}