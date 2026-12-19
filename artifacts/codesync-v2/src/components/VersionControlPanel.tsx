import {
  Check,
  ChevronDown,
  GitBranch,
  GitCommitHorizontal,
  History,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";

import {
  useMemo,
  useState,
} from "react";

import {
  getListProjectBranchesQueryKey,
  getListProjectBranchCommitsQueryKey,
  useCreateProjectCommit,
  useCheckoutProjectBranch,
  useCreateProjectBranch,
  useListProjectBranches,
  useListProjectBranchCommits,
} from "@workspace/api-client-react";


type VersionControlPanelProps = {
  projectId: string;

  onClose: () => void;

  onBranchCheckout: (
    files: Array<{
      id: string;
      name: string;
      path: string;
      content?: string | null;
      type: string;
      parentId?: string | null;
    }>
  ) => void;
};


/*
 * FORMAT DATE
 */
function formatCommitDate(
  value: string
): string {

  const date =
    new Date(
      value
    );


  if (
    Number.isNaN(
      date.getTime()
    )
  ) {

    return value;

  }


  return date.toLocaleString(
    undefined,
    {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  );

}


/*
 * VERSION CONTROL PANEL
 */
export default function VersionControlPanel({
  projectId,
  onClose,
   onBranchCheckout,
}: VersionControlPanelProps) {


  /*
   * UI STATE
   */
  const [
    selectedBranchId,
    setSelectedBranchId,
  ] = useState<
    string | null
  >(
    null
  );


  const [
    isBranchMenuOpen,
    setIsBranchMenuOpen,
  ] = useState(
    false
  );


  const [
    isCreatingBranch,
    setIsCreatingBranch,
  ] = useState(
    false
  );


  const [
    newBranchName,
    setNewBranchName,
  ] = useState(
    ""
  );


  const [
    commitMessage,
    setCommitMessage,
  ] = useState(
    ""
  );


  /*
   * BRANCHES
   */
  const branchesQuery =
  useListProjectBranches(
    projectId ?? "",
    {
      query: {
        queryKey:
          getListProjectBranchesQueryKey(
            projectId ?? ""
          ),

        enabled:
          Boolean(
            projectId
          ),

        retry: false,

        refetchOnWindowFocus:
          false,
      },
    }
  );

  /*
   * CREATE BRANCH
   */
  const createProjectBranch =
    useCreateProjectBranch();


  /*
   * CREATE COMMIT
   */
  const createProjectCommit =
    useCreateProjectCommit();

    const checkoutProjectBranch =
  useCheckoutProjectBranch();

  /*
   * BRANCH LIST
   */
  const branches =
    useMemo(
      () =>
        branchesQuery.data?.data ??
        [],
      [
        branchesQuery.data,
      ]
    );


  /*
   * SELECT DEFAULT BRANCH
   */
  const selectedBranch =
    useMemo(
      () => {


        if (
          selectedBranchId
        ) {

          const selected =
            branches.find(
              (branch) =>
                branch.id ===
                selectedBranchId
            );


          if (
            selected
          ) {

            return selected;

          }

        }


        return (
          branches.find(
            (branch) =>
              branch.isDefault
          ) ??
          branches[0] ??
          null
        );

      },
      [
        branches,
        selectedBranchId,
      ]
    );


  /*
   * ACTIVE BRANCH
   */
  const activeBranchId =
    selectedBranch?.id ??
    "";


  /*
   * COMMITS
   */
  const commitsQuery =
  useListProjectBranchCommits(
    projectId ?? "",
    activeBranchId,
    {
      query: {
        queryKey:
          getListProjectBranchCommitsQueryKey(
            projectId ?? "",
            activeBranchId
          ),

        enabled:
          Boolean(
            projectId &&
            activeBranchId
          ),

        retry: false,

        refetchOnWindowFocus:
          false,
      },
    }
  );


  /*
   * COMMIT LIST
   */
  const commits =
    useMemo(
      () =>
        commitsQuery.data?.data ??
        [],
      [
        commitsQuery.data,
      ]
    );


  /*
 * SELECT / CHECKOUT BRANCH
 */
const handleSelectBranch =
  (
    branchId: string
  ) => {

    if (
      !projectId
    ) {

      return;

    }


    if (
      branchId ===
      selectedBranchId
    ) {

      setIsBranchMenuOpen(
        false
      );

      return;

    }


    checkoutProjectBranch.mutate(
      {
        projectId,
        branchId,
      },
      {

        onSuccess: (
          response
        ) => {


          const checkoutData =
            response.data;


          /*
           * UPDATE SELECTED BRANCH
           */
          setSelectedBranchId(
            checkoutData.branch.id
          );


          /*
           * CLOSE BRANCH MENU
           */
          setIsBranchMenuOpen(
            false
          );


          /*
           * LOAD BRANCH FILE SNAPSHOT
           *
           * This sends the files returned
           * from the branch checkout API
           * to ProjectWorkspacePage.
           */
          onBranchCheckout(
            checkoutData.files
          );


          /*
           * REFRESH COMMIT HISTORY
           */
          commitsQuery.refetch();


          /*
           * REFRESH BRANCHES
           */
          branchesQuery.refetch();

        },


        onError: (
          error
        ) => {

          console.error(
            "Branch checkout error:",
            error
          );


          window.alert(
            "Unable to switch branch."
          );

        },

      }
    );

  };


  /*
   * START CREATE BRANCH
   */
  const handleStartCreateBranch =
    () => {

      setNewBranchName(
        ""
      );


      setIsCreatingBranch(
        true
      );


      setIsBranchMenuOpen(
        false
      );

    };


  /*
   * CANCEL CREATE BRANCH
   */
  const handleCancelCreateBranch =
    () => {

      setNewBranchName(
        ""
      );


      setIsCreatingBranch(
        false
      );

    };


  /*
   * CREATE BRANCH
   */
  const handleCreateBranch =
    () => {

      if (
        !projectId
      ) {

        return;

      }


      const trimmedName =
        newBranchName.trim();


      if (
        !trimmedName
      ) {

        window.alert(
          "Branch name cannot be empty."
        );

        return;

      }


      if (
        trimmedName.includes(
          " "
        )
      ) {

        window.alert(
          "Branch name cannot contain spaces."
        );

        return;

      }


      const duplicateExists =
        branches.some(
          (branch) =>
            branch.name ===
            trimmedName
        );


      if (
        duplicateExists
      ) {

        window.alert(
          "A branch with this name already exists."
        );

        return;

      }


      createProjectBranch.mutate(
        {
          projectId,

          data: {

            name:
              trimmedName,

            sourceBranchId:
              selectedBranch?.id ??
              null,

          },

        },
        {

          onSuccess: (
            response
          ) => {


            const createdBranch =
              response.data;


            setSelectedBranchId(
              createdBranch.id
            );


            setNewBranchName(
              ""
            );


            setIsCreatingBranch(
              false
            );


            branchesQuery.refetch();

          },


          onError: (
            error
          ) => {

            console.error(
              "Create branch error:",
              error
            );


            window.alert(
              "Unable to create branch."
            );

          },

        }
      );

    };


  /*
   * CREATE COMMIT
   */
  const handleCreateCommit =
    () => {

      if (
        !projectId
      ) {

        return;

      }


      if (
        !selectedBranch
      ) {

        window.alert(
          "Please select a branch."
        );

        return;

      }


      const trimmedMessage =
        commitMessage.trim();


      if (
        !trimmedMessage
      ) {

        window.alert(
          "Commit message cannot be empty."
        );

        return;

      }


      createProjectCommit.mutate(
        {

          projectId,

          data: {

            branchId:
              selectedBranch.id,

            message:
              trimmedMessage,

          },

        },
        {

          onSuccess: () => {


            setCommitMessage(
              ""
            );


            commitsQuery.refetch();

          },


          onError: (
            error
          ) => {

            console.error(
              "Create commit error:",
              error
            );


            window.alert(
              "Unable to create commit."
            );

          },

        }
      );

    };


  /*
   * REFRESH
   */
  const handleRefresh =
    () => {


      branchesQuery.refetch();


      if (
        activeBranchId
      ) {

        commitsQuery.refetch();

      }

    };


  /*
   * LOADING
   */
  if (
    branchesQuery.isLoading
  ) {

    return (

      <aside className="workspace-version-control">


        <div className="workspace-version-header">


          <div className="workspace-version-title">

            <GitBranch
              size={16}
            />

            <span>
              VERSION CONTROL
            </span>

          </div>


          <button
            type="button"
            className="workspace-version-close"
            onClick={onClose}
            aria-label="Close Version Control"
          >

            <X size={16} />

          </button>

        </div>


        <div className="workspace-version-loading">

          <RefreshCw
            size={18}
            className="workspace-version-spinner"
          />

          <span>
            Loading version control...
          </span>

        </div>

      </aside>

    );

  }


  /*
   * ERROR
   */
  if (
    branchesQuery.isError
  ) {

    return (

      <aside className="workspace-version-control">


        <div className="workspace-version-header">


          <div className="workspace-version-title">

            <GitBranch
              size={16}
            />

            <span>
              VERSION CONTROL
            </span>

          </div>


          <button
            type="button"
            className="workspace-version-close"
            onClick={onClose}
            aria-label="Close Version Control"
          >

            <X size={16} />

          </button>

        </div>


        <div className="workspace-version-error">

          <GitBranch
            size={28}
          />

          <h3>
            Unable to load branches
          </h3>

          <p>
            Please check your connection.
          </p>


          <button
            type="button"
            onClick={() =>
              branchesQuery.refetch()
            }
          >

            Try Again

          </button>

        </div>

      </aside>

    );

  }


  /*
   * PANEL
   */
  return (

    <aside className="workspace-version-control">


      {/* =====================================
          HEADER
         ===================================== */}

      <div className="workspace-version-header">


        <div className="workspace-version-title">

          <GitBranch
            size={16}
          />

          <span>
            VERSION CONTROL
          </span>

        </div>


        <div className="workspace-version-header-actions">


          <button
            type="button"
            className="workspace-version-refresh"
            onClick={handleRefresh}
            aria-label="Refresh Version Control"
            title="Refresh"
          >

            <RefreshCw
              size={14}
            />

          </button>


          <button
            type="button"
            className="workspace-version-close"
            onClick={onClose}
            aria-label="Close Version Control"
            title="Close"
          >

            <X size={16} />

          </button>

        </div>

      </div>


      {/* =====================================
          BRANCH SECTION
         ===================================== */}

      <div className="workspace-version-section">


        <div className="workspace-version-section-label">

          BRANCH

        </div>


        <div className="workspace-branch-controls">


          <div className="workspace-branch-selector-wrapper">


            <button
              type="button"
              className="workspace-branch-selector"
              onClick={() =>
                setIsBranchMenuOpen(
                  (current) =>
                    !current
                )
              }
            >


              <div className="workspace-branch-selector-name">

                <GitBranch
                  size={14}
                />


                <span>

                  {selectedBranch?.name ??
                    "No branch"}

                </span>

              </div>


              <ChevronDown
                size={14}
                className={
                  isBranchMenuOpen
                    ? "workspace-branch-chevron-open"
                    : ""
                }
              />

            </button>


            {isBranchMenuOpen && (

              <div className="workspace-branch-menu">


                {branches.length === 0 && (

                  <div className="workspace-branch-menu-empty">

                    No branches available

                  </div>

                )}


                {branches.map(
                  (branch) => (

                    <button
  key={branch.id}
  type="button"
  disabled={
    checkoutProjectBranch.isPending
  }
  className={
    `workspace-branch-menu-item ${
      branch.id ===
      selectedBranch?.id
        ? "workspace-branch-menu-item-active"
        : ""
    }`
  }
  onClick={() =>
    handleSelectBranch(
      branch.id
    )
  }
>


                      <GitBranch
                        size={13}
                      />


                      <span>

                        {branch.name}

                      </span>


                      {branch.isDefault && (

                        <span className="workspace-branch-default-badge">

                          DEFAULT

                        </span>

                      )}


                      {branch.id ===
                        selectedBranch?.id && (

                        <Check
                          size={13}
                        />

                      )}

                    </button>

                  )
                )}

              </div>

            )}

          </div>


          <button
            type="button"
            className="workspace-create-branch-button"
            onClick={
              handleStartCreateBranch
            }
            title="Create Branch"
          >

            <Plus size={15} />

          </button>

        </div>


        {isCreatingBranch && (

          <div className="workspace-create-branch-form">


            <input
              autoFocus
              value={newBranchName}
              placeholder="feature/my-branch"
              onChange={(event) =>
                setNewBranchName(
                  event.target.value
                )
              }
              onKeyDown={(event) => {

                if (
                  event.key ===
                  "Enter"
                ) {

                  event.preventDefault();


                  handleCreateBranch();

                }


                if (
                  event.key ===
                  "Escape"
                ) {

                  event.preventDefault();


                  handleCancelCreateBranch();

                }

              }}
            />


            <div className="workspace-create-branch-actions">


              <button
                type="button"
                className="workspace-branch-confirm"
                onClick={
                  handleCreateBranch
                }
                disabled={
                  createProjectBranch.isPending
                }
              >

                <Check size={14} />

              </button>


              <button
                type="button"
                className="workspace-branch-cancel"
                onClick={
                  handleCancelCreateBranch
                }
                disabled={
                  createProjectBranch.isPending
                }
              >

                <X size={14} />

              </button>

            </div>

          </div>

        )}

      </div>


      {/* =====================================
          COMMIT SECTION
         ===================================== */}

      <div className="workspace-version-section">


        <div className="workspace-version-section-label">

          CREATE COMMIT

        </div>


        <textarea
          className="workspace-commit-message"
          value={commitMessage}
          placeholder="Describe your changes..."
          maxLength={500}
          onChange={(event) =>
            setCommitMessage(
              event.target.value
            )
          }
          onKeyDown={(event) => {

            if (
              event.key ===
                "Enter" &&
              (
                event.metaKey ||
                event.ctrlKey
              )
            ) {

              event.preventDefault();


              handleCreateCommit();

            }

          }}
        />


        <div className="workspace-commit-footer">


          <span>

            {commitMessage.length}/500

          </span>


          <span>

            ⌘/Ctrl + Enter

          </span>

        </div>


        <button
          type="button"
          className="workspace-create-commit-button"
          onClick={
            handleCreateCommit
          }
          disabled={
            createProjectCommit.isPending ||
            !selectedBranch ||
            !commitMessage.trim()
          }
        >


          <GitCommitHorizontal
            size={15}
          />


          <span>

            {createProjectCommit.isPending
              ? "COMMITTING..."
              : "COMMIT CHANGES"}

          </span>

        </button>

      </div>


      {/* =====================================
          COMMIT HISTORY
         ===================================== */}

      <div className="workspace-version-history">


        <div className="workspace-version-history-header">


          <div className="workspace-version-section-label">

            COMMIT HISTORY

          </div>


          <span>

            {commits.length}

          </span>

        </div>


        <div className="workspace-commit-list">


          {commitsQuery.isLoading && (

            <div className="workspace-commit-loading">

              <RefreshCw
                size={16}
                className="workspace-version-spinner"
              />

              Loading commits...

            </div>

          )}


          {!commitsQuery.isLoading &&
            !commitsQuery.isError &&
            commits.length === 0 && (

            <div className="workspace-commit-empty">


              <History
                size={28}
              />


              <h3>
                No commits yet
              </h3>


              <p>
                Create your first commit
                to save a snapshot of
                this project.
              </p>

            </div>

          )}


          {commitsQuery.isError && (

            <div className="workspace-commit-empty">

              <History
                size={28}
              />

              <h3>
                Unable to load commits
              </h3>

              <p>
                Please try refreshing.
              </p>

            </div>

          )}


          {commits.map(
            (
              commit,
              index
            ) => (

              <div
                key={commit.id}
                className="workspace-commit-item"
              >


                <div className="workspace-commit-timeline">


                  <span className="workspace-commit-node">

                    <GitCommitHorizontal
                      size={12}
                    />

                  </span>


                  {index <
                    commits.length - 1 && (

                    <span className="workspace-commit-line" />

                  )}

                </div>


                <div className="workspace-commit-content">


                  <div className="workspace-commit-history-message">

                    {commit.message}

                  </div>


                  <div className="workspace-commit-meta">


                    <span className="workspace-commit-sequence">

                      #{commit.sequence}

                    </span>


                    <span>

                      {formatCommitDate(
                        commit.createdAt
                      )}

                    </span>

                  </div>


                  <div className="workspace-commit-id">

                    {commit.id.slice(
                      0,
                      8
                    )}

                  </div>

                </div>

              </div>

            )
          )}

        </div>

      </div>

    </aside>

  );

}