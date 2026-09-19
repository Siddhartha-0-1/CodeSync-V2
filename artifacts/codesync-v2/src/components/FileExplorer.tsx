import {
  Check,
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileJson,
  FilePenLine,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Trash2,
  X,
} from "lucide-react";

import {
  useMemo,
  useState,
} from "react";

import type {
  KeyboardEvent,
} from "react";


export type WorkspaceFile = {
  id: string;
  name: string;
  path: string;
  content: string;
  language: string;
  type: "file";
  parentId: string | null;
};


export type WorkspaceFolder = {
  id: string;
  name: string;
  path: string;
  type: "folder";
  parentId: string | null;
};


export type WorkspaceItem =
  | WorkspaceFile
  | WorkspaceFolder;


type FileExplorerProps = {
  files: WorkspaceItem[];

  activeFileId: string | null;

  onSelectFile: (
    file: WorkspaceFile
  ) => void;

  onCreateFile: (
    parentId: string | null
  ) => void;

  onCreateFolder: (
    parentId: string | null
  ) => void;

  onRenameItem: (
    item: WorkspaceItem,
    name: string
  ) => void;

  onDeleteItem: (
    item: WorkspaceItem
  ) => void;
};


/* =========================================================
   FILE ICON
   ========================================================= */

function getFileIcon(
  name: string
) {

  if (
    name.endsWith(".json")
  ) {

    return (
      <FileJson
        size={15}
        className="text-amber-300"
      />
    );

  }


  if (
    name.endsWith(".ts") ||
    name.endsWith(".tsx") ||
    name.endsWith(".js") ||
    name.endsWith(".jsx")
  ) {

    return (
      <FileCode2
        size={15}
        className="text-blue-300"
      />
    );

  }


  return (
    <FileText
      size={15}
      className="text-slate-400"
    />
  );

}


/* =========================================================
   TREE NODE PROPS
   ========================================================= */

type TreeNodeProps = {
  item: WorkspaceItem;

  items: WorkspaceItem[];

  level: number;

  activeFileId: string | null;

  expandedFolders: Set<string>;

  onToggleFolder: (
    folderId: string
  ) => void;

  onSelectFile: (
    file: WorkspaceFile
  ) => void;

  onCreateFile: (
    parentId: string | null
  ) => void;

  onCreateFolder: (
    parentId: string | null
  ) => void;

  onRenameItem: (
    item: WorkspaceItem,
    name: string
  ) => void;

  onDeleteItem: (
    item: WorkspaceItem
  ) => void;
};


/* =========================================================
   TREE NODE
   ========================================================= */

function TreeNode({
  item,
  items,
  level,
  activeFileId,
  expandedFolders,
  onToggleFolder,
  onSelectFile,
  onCreateFile,
  onCreateFolder,
  onRenameItem,
  onDeleteItem,
}: TreeNodeProps) {


  /* =========================================
     RENAME STATE
     ========================================= */

  const [
    isRenaming,
    setIsRenaming,
  ] = useState(false);


  const [
    renameValue,
    setRenameValue,
  ] = useState(
    item.name
  );


  /* =========================================
     CHILDREN
     ========================================= */

  const children =
    useMemo(
      () =>
        items
          .filter(
            (
              candidate
            ) =>
              candidate.parentId ===
              item.id
          )
          .sort(
            (
              a,
              b
            ) => {

              if (
                a.type !==
                b.type
              ) {

                return (
                  a.type === "folder"
                    ? -1
                    : 1
                );

              }


              return a.name.localeCompare(
                b.name
              );

            }
          ),
      [
        item.id,
        items,
      ]
    );


  /* =========================================
     RENAME
     ========================================= */

  const startRename =
    () => {

      setRenameValue(
        item.name
      );


      setIsRenaming(
        true
      );

    };


  const cancelRename =
    () => {

      setRenameValue(
        item.name
      );


      setIsRenaming(
        false
      );

    };


  const submitRename =
    () => {

      const trimmedName =
        renameValue.trim();


      if (
        !trimmedName
      ) {

        window.alert(
          "Name cannot be empty."
        );

        return;

      }


      if (
        trimmedName === "." ||
        trimmedName === ".."
      ) {

        window.alert(
          "This name is not allowed."
        );

        return;

      }


      if (
        trimmedName.includes("/")
      ) {

        window.alert(
          "Name cannot contain '/'."
        );

        return;

      }


      if (
        trimmedName === item.name
      ) {

        setIsRenaming(
          false
        );

        return;

      }


      onRenameItem(
        item,
        trimmedName
      );


      setIsRenaming(
        false
      );

    };


  const handleRenameKeyDown =
    (
      event: KeyboardEvent<
        HTMLInputElement
      >
    ) => {

      if (
        event.key === "Enter"
      ) {

        event.preventDefault();


        submitRename();

        return;

      }


      if (
        event.key === "Escape"
      ) {

        event.preventDefault();


        cancelRename();

      }

    };


  /* =========================================
     ACTIONS
     ========================================= */

  const handleRename =
    (
      event: React.MouseEvent<
        HTMLButtonElement
      >
    ) => {

      event.stopPropagation();


      startRename();

    };


  const handleDelete =
    (
      event: React.MouseEvent<
        HTMLButtonElement
      >
    ) => {

      event.stopPropagation();


      onDeleteItem(
        item
      );

    };


  const handleCreateFile =
    (
      event: React.MouseEvent<
        HTMLButtonElement
      >
    ) => {

      event.stopPropagation();


      onCreateFile(
        item.id
      );

    };


  const handleCreateFolder =
    (
      event: React.MouseEvent<
        HTMLButtonElement
      >
    ) => {

      event.stopPropagation();


      onCreateFolder(
        item.id
      );

    };


  /* =========================================
     RENAME ACTIONS
     ========================================= */

  const renderRenameActions =
    () => (

      <div
        className="
          workspace-tree-rename-actions
        "
      >

        <button
          type="button"
          title="Save Rename"
          aria-label="Save Rename"
          className="
            workspace-tree-action
            workspace-tree-rename-save
          "
          onClick={(
            event
          ) => {

            event.stopPropagation();


            submitRename();

          }}
        >

          <Check
            size={14}
          />

        </button>


        <button
          type="button"
          title="Cancel Rename"
          aria-label="Cancel Rename"
          className="
            workspace-tree-action
            workspace-tree-rename-cancel
          "
          onClick={(
            event
          ) => {

            event.stopPropagation();


            cancelRename();

          }}
        >

          <X
            size={14}
          />

        </button>

      </div>

    );


  /* =========================================
     FILE ACTION PILL
     ========================================= */

  const renderFileActions =
    () => (

      <div
        className="
          workspace-tree-action-pill
        "
      >

        <button
          type="button"
          title="Rename File"
          aria-label="Rename File"
          className="
            workspace-tree-action
          "
          onClick={
            handleRename
          }
        >

          <FilePenLine
            size={13}
          />

        </button>


        <button
          type="button"
          title="Delete File"
          aria-label="Delete File"
          className="
            workspace-tree-action
            workspace-tree-action-delete
          "
          onClick={
            handleDelete
          }
        >

          <Trash2
            size={13}
          />

        </button>

      </div>

    );


  /* =========================================
     FOLDER ACTION PILL
     ========================================= */

  const renderFolderActions =
    () => (

      <div
        className="
          workspace-tree-action-pill
        "
      >

        <button
          type="button"
          title="Rename Folder"
          aria-label="Rename Folder"
          className="
            workspace-tree-action
          "
          onClick={
            handleRename
          }
        >

          <FilePenLine
            size={13}
          />

        </button>


        <button
          type="button"
          title="New File"
          aria-label="New File"
          className="
            workspace-tree-action
          "
          onClick={
            handleCreateFile
          }
        >

          <FilePlus2
            size={13}
          />

        </button>


        <button
          type="button"
          title="New Folder"
          aria-label="New Folder"
          className="
            workspace-tree-action
          "
          onClick={
            handleCreateFolder
          }
        >

          <FolderPlus
            size={13}
          />

        </button>


        <button
          type="button"
          title="Delete Folder"
          aria-label="Delete Folder"
          className="
            workspace-tree-action
            workspace-tree-action-delete
          "
          onClick={
            handleDelete
          }
        >

          <Trash2
            size={13}
          />

        </button>

      </div>

    );


  /* =========================================
     FOLDER
     ========================================= */

  if (
    item.type === "folder"
  ) {

    const isOpen =
      expandedFolders.has(
        item.id
      );


    return (

      <>

        <div
          className={`
            workspace-tree-item
            workspace-tree-folder-item
            ${
              isRenaming
                ? "workspace-tree-item-renaming"
                : ""
            }
          `}
          style={{
            paddingLeft:
              12 + level * 16,
          }}
        >


          <button
            type="button"
            className="
              workspace-folder-row
            "
            onClick={() => {

              if (
                isRenaming
              ) {

                return;

              }


              onToggleFolder(
                item.id
              );

            }}
          >


            <span
              className="
                workspace-tree-chevron
              "
            >

              {isOpen ? (

                <ChevronDown
                  size={15}
                />

              ) : (

                <ChevronRight
                  size={15}
                />

              )}

            </span>


            {isOpen ? (

              <FolderOpen
                size={16}
                className="
                  workspace-folder-icon
                "
              />

            ) : (

              <Folder
                size={16}
                className="
                  workspace-folder-icon
                "
              />

            )}


            {isRenaming ? (

              <input
                autoFocus
                value={renameValue}
                className="
                  workspace-tree-rename-input
                "
                onChange={(
                  event
                ) => {

                  setRenameValue(
                    event.target.value
                  );

                }}
                onKeyDown={
                  handleRenameKeyDown
                }
                onClick={(
                  event
                ) => {

                  event.stopPropagation();

                }}
              />

            ) : (

              <span
                className="
                  workspace-tree-name
                "
              >

                {item.name}

              </span>

            )}

          </button>


          {isRenaming
            ? renderRenameActions()
            : renderFolderActions()
          }

        </div>


        {isOpen &&

          children.map(
            (
              child
            ) => (

              <TreeNode
                key={child.id}
                item={child}
                items={items}
                level={
                  level + 1
                }
                activeFileId={
                  activeFileId
                }
                expandedFolders={
                  expandedFolders
                }
                onToggleFolder={
                  onToggleFolder
                }
                onSelectFile={
                  onSelectFile
                }
                onCreateFile={
                  onCreateFile
                }
                onCreateFolder={
                  onCreateFolder
                }
                onRenameItem={
                  onRenameItem
                }
                onDeleteItem={
                  onDeleteItem
                }
              />

            )
          )}

      </>

    );

  }


  /* =========================================
     FILE
     ========================================= */

  const isActive =
    activeFileId ===
    item.id;


  return (

    <div
      className={`
        workspace-tree-item
        workspace-tree-file-item
        ${
          isActive
            ? "workspace-tree-item-active"
            : ""
        }
        ${
          isRenaming
            ? "workspace-tree-item-renaming"
            : ""
        }
      `}
      style={{
        paddingLeft:
          12 + level * 16,
      }}
    >


      <button
        type="button"
        className={`
          workspace-file-row
          ${
            isActive
              ? "workspace-file-row-active"
              : ""
          }
        `}
        onClick={() => {

          if (
            isRenaming
          ) {

            return;

          }


          onSelectFile(
            item
          );

        }}
      >


        <span
          className="
            workspace-file-icon
          "
        >

          {getFileIcon(
            item.name
          )}

        </span>


        {isRenaming ? (

          <input
            autoFocus
            value={renameValue}
            className="
              workspace-tree-rename-input
            "
            onChange={(
              event
            ) => {

              setRenameValue(
                event.target.value
              );

            }}
            onKeyDown={
              handleRenameKeyDown
            }
            onClick={(
              event
            ) => {

              event.stopPropagation();

            }}
          />

        ) : (

          <span
            className="
              workspace-tree-name
            "
          >

            {item.name}

          </span>

        )}

      </button>


      {isRenaming
        ? renderRenameActions()
        : renderFileActions()
      }

    </div>

  );

}


/* =========================================================
   FILE EXPLORER
   ========================================================= */

export default function FileExplorer({
  files,
  activeFileId,
  onSelectFile,
  onCreateFile,
  onCreateFolder,
  onRenameItem,
  onDeleteItem,
}: FileExplorerProps) {


  const [
    expandedFolders,
    setExpandedFolders,
  ] = useState<
    Set<string>
  >(
    new Set()
  );


  /* =========================================
     ROOT ITEMS
     ========================================= */

  const rootItems =
    useMemo(
      () =>
        files
          .filter(
            (
              item
            ) =>
              item.parentId === null
          )
          .sort(
            (
              a,
              b
            ) => {

              if (
                a.type !==
                b.type
              ) {

                return (
                  a.type === "folder"
                    ? -1
                    : 1
                );

              }


              return a.name.localeCompare(
                b.name
              );

            }
          ),
      [files]
    );


  /* =========================================
     TOGGLE FOLDER
     ========================================= */

  const handleToggleFolder =
    (
      folderId: string
    ) => {

      setExpandedFolders(
        (
          current
        ) => {

          const next =
            new Set(
              current
            );


          if (
            next.has(
              folderId
            )
          ) {

            next.delete(
              folderId
            );

          } else {

            next.add(
              folderId
            );

          }


          return next;

        }
      );

    };


  return (

    <aside
      className="
        workspace-explorer
      "
    >


      {/* EXPLORER HEADER */}

      <div
        className="
          workspace-panel-title
          workspace-panel-title-row
        "
      >

        <span>

          EXPLORER

        </span>


        <div
          className="
            workspace-explorer-toolbar
          "
        >


          <button
            type="button"
            title="New File"
            aria-label="New File"
            onClick={() =>
              onCreateFile(
                null
              )
            }
          >

            <FilePlus2
              size={16}
            />

          </button>


          <button
            type="button"
            title="New Folder"
            aria-label="New Folder"
            onClick={() =>
              onCreateFolder(
                null
              )
            }
          >

            <FolderPlus
              size={16}
            />

          </button>

        </div>

      </div>


      {/* PROJECT LABEL */}

      <div
        className="
          workspace-project-label
        "
      >

        PROJECT FILES

      </div>


      {/* FILE TREE */}

      <div
        className="
          workspace-file-tree
        "
      >

        {rootItems.map(
          (
            item
          ) => (

            <TreeNode
              key={item.id}
              item={item}
              items={files}
              level={0}
              activeFileId={
                activeFileId
              }
              expandedFolders={
                expandedFolders
              }
              onToggleFolder={
                handleToggleFolder
              }
              onSelectFile={
                onSelectFile
              }
              onCreateFile={
                onCreateFile
              }
              onCreateFolder={
                onCreateFolder
              }
              onRenameItem={
                onRenameItem
              }
              onDeleteItem={
                onDeleteItem
              }
            />

          )
        )}


        {rootItems.length ===
          0 && (

          <div
            className="
              workspace-empty-files
            "
          >

            No files yet

          </div>

        )}

      </div>


      {/* FOOTER */}

      <div
        className="
          workspace-explorer-footer
        "
      >

        <span
          className="
            workspace-status-dot
          "
        />


        <span>

          LOCAL SESSION

        </span>

      </div>

    </aside>

  );

}