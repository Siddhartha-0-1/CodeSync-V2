import {
  ChevronDown,
  ChevronUp,
  Eye,
  Radio,
  Users,
} from "lucide-react";

import {
  useMemo,
  useState,
} from "react";


export type CollaborationUser = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
};


export type CollaborationCursor = {
  userId: string;
  name: string;
  username: string;
  fileId: string;
  lineNumber: number;
  column: number;
};


type CollaborationHubProps = {
  isConnected: boolean;

  onlineUsers: CollaborationUser[];

  remoteCursors: CollaborationCursor[];

  activeFileId: string | null;

  activeFileName?: string | null;
};


export default function CollaborationHub({
  isConnected,
  onlineUsers,
  remoteCursors,
  activeFileId,
  activeFileName,
}: CollaborationHubProps) {


  const [
    isExpanded,
    setIsExpanded,
  ] = useState(false);


  /*
   * USERS CURRENTLY EDITING
   */
  const editingUserIds =
    useMemo(
      () =>
        new Set(
          remoteCursors.map(
            (cursor) =>
              cursor.userId
          )
        ),
      [
        remoteCursors,
      ]
    );


  /*
   * USERS EDITING CURRENT FILE
   */
  const currentFileEditors =
    useMemo(
      () =>
        remoteCursors.filter(
          (cursor) =>
            cursor.fileId ===
            activeFileId
        ),
      [
        remoteCursors,
        activeFileId,
      ]
    );


  /*
   * GET USER INITIAL
   */
  const getInitial = (
    user: CollaborationUser
  ) => {

    return (
      user.name ||
      user.username ||
      "U"
    )
      .charAt(0)
      .toUpperCase();

  };


  /*
   * GET USER NAME
   */
  const getUserName = (
    user: CollaborationUser
  ) => {

    return (
      user.name ||
      user.username ||
      "Unknown User"
    );

  };


  return (

    <section
      className={
        `collaboration-hub ${
          isExpanded
            ? "collaboration-hub-expanded"
            : ""
        }`
      }
    >


      {/* ===============================
          HUB HEADER
      =============================== */}

      <button
        type="button"
        className="collaboration-hub-header"
        onClick={() =>
          setIsExpanded(
            (current) =>
              !current
          )
        }
      >


        <div className="collaboration-hub-title">


          <div
            className={
              `collaboration-live-icon ${
                isConnected
                  ? "collaboration-live-icon-active"
                  : "collaboration-live-icon-offline"
              }`
            }
          >

            <Radio size={15} />

          </div>


          <div className="collaboration-title-content">


            <span className="collaboration-title">

              LIVE COLLABORATION

            </span>


            <span className="collaboration-subtitle">

              {isConnected
                ? "Workspace synchronized"
                : "Waiting for connection"}

            </span>


          </div>


        </div>


        <div className="collaboration-hub-header-right">


          <div
            className={
              `collaboration-connection-status ${
                isConnected
                  ? "collaboration-connection-online"
                  : "collaboration-connection-offline"
              }`
            }
          >


            <span
              className="collaboration-connection-dot"
            />


            <span>

              {isConnected
                ? "LIVE"
                : "OFFLINE"}

            </span>


          </div>


          {isExpanded ? (

            <ChevronUp size={16} />

          ) : (

            <ChevronDown size={16} />

          )}


        </div>


      </button>



      {/* ===============================
          QUICK SUMMARY
      =============================== */}

      <div className="collaboration-summary">


        {/* ONLINE */}

        <div className="collaboration-summary-item">


          <div className="collaboration-summary-icon">

            <Users size={15} />

          </div>


          <div>


            <span className="collaboration-summary-value">

              {onlineUsers.length}

            </span>


            <span className="collaboration-summary-label">

              ONLINE

            </span>


          </div>


        </div>



        {/* EDITING */}

        <div className="collaboration-summary-item">


          <div className="collaboration-summary-icon">

            <Radio size={15} />

          </div>


          <div>


            <span className="collaboration-summary-value">

              {editingUserIds.size}

            </span>


            <span className="collaboration-summary-label">

              EDITING

            </span>


          </div>


        </div>



        {/* VIEWING FILE */}

        <div className="collaboration-summary-item">


          <div className="collaboration-summary-icon">

            <Eye size={15} />

          </div>


          <div>


            <span className="collaboration-summary-value">

              {currentFileEditors.length}

            </span>


            <span className="collaboration-summary-label">

              THIS FILE

            </span>


          </div>


        </div>


      </div>



      {/* ===============================
          EXPANDABLE CONTENT
      =============================== */}

      {isExpanded && (


        <div className="collaboration-hub-content">



          {/* ===============================
              ACTIVE FILE ACTIVITY
          =============================== */}

          <div className="collaboration-section">


            <div className="collaboration-section-header">


              <span>

                ACTIVE FILE

              </span>


              <span className="collaboration-section-count">

                {currentFileEditors.length}

              </span>


            </div>



            {activeFileName ? (

              <div className="collaboration-active-file">


                <div className="collaboration-active-file-indicator">

                  <span />


                </div>


                <div className="collaboration-active-file-content">


                  <span className="collaboration-active-file-name">

                    {activeFileName}

                  </span>


                  <span className="collaboration-active-file-status">


                    {currentFileEditors.length > 0

                      ? `${currentFileEditors.length} collaborator${
                          currentFileEditors.length === 1
                            ? ""
                            : "s"
                        } editing`

                      : "No remote collaborator editing"

                    }


                  </span>


                </div>


              </div>

            ) : (


              <div className="collaboration-empty-state">

                Select a file to view activity.

              </div>


            )}


          </div>



          {/* ===============================
              COLLABORATORS
          =============================== */}

          <div className="collaboration-section">


            <div className="collaboration-section-header">


              <span>

                COLLABORATORS

              </span>


              <span className="collaboration-section-count">

                {onlineUsers.length}

              </span>


            </div>



            {onlineUsers.length === 0 ? (


              <div className="collaboration-empty-state">

                No collaborators are currently online.

              </div>


            ) : (


              <div className="collaboration-user-list">


                {onlineUsers.map(
                  (user) => {


                    const isEditing =
                      editingUserIds.has(
                        user.id
                      );


                    const userCursor =
                      remoteCursors.find(
                        (cursor) =>
                          cursor.userId ===
                          user.id
                      );


                    const isEditingCurrentFile =
                      userCursor?.fileId ===
                      activeFileId;



                    return (


                      <div
                        key={user.id}
                        className="collaboration-user"
                      >


                        {/* AVATAR */}

                        <div className="collaboration-user-avatar">


                          {user.avatarUrl ? (


                            <img
                              src={user.avatarUrl}
                              alt={
                                getUserName(
                                  user
                                )
                              }
                            />


                          ) : (


                            <span>

                              {getInitial(
                                user
                              )}

                            </span>


                          )}


                          <span className="collaboration-user-online-dot" />


                        </div>



                        {/* USER INFO */}

                        <div className="collaboration-user-info">


                          <span className="collaboration-user-name">

                            {getUserName(
                              user
                            )}

                          </span>


                          <span className="collaboration-user-username">

                            @
                            {user.username}

                          </span>


                        </div>



                        {/* ACTIVITY */}

                        <div className="collaboration-user-activity">


                          {isEditing ? (


                            <span
                              className={
                                isEditingCurrentFile
                                  ? "collaboration-user-editing-current"
                                  : "collaboration-user-editing"
                              }
                            >


                              <span className="collaboration-user-activity-dot" />


                              {isEditingCurrentFile
                                ? "EDITING"
                                : "ACTIVE"}

                            </span>


                          ) : (


                            <span className="collaboration-user-viewing">


                              <Eye
                                size={13}
                              />


                              ONLINE

                            </span>


                          )}


                        </div>


                      </div>


                    );


                  }
                )}


              </div>


            )}


          </div>



          {/* ===============================
              LIVE ACTIVITY
          =============================== */}

          <div className="collaboration-section collaboration-live-activity">


            <div className="collaboration-live-activity-header">


              <Radio size={14} />


              <span>

                LIVE ACTIVITY

              </span>


            </div>



            <p>


              {isConnected

                ? onlineUsers.length === 0

                  ? "Your workspace is connected and ready for collaboration."

                  : remoteCursors.length > 0

                    ? `${
                        editingUserIds.size
                      } collaborator${
                        editingUserIds.size === 1
                          ? ""
                          : "s"
                      } currently ${
                        editingUserIds.size === 1
                          ? "is"
                          : "are"
                      } editing the project.`

                    : `${
                        onlineUsers.length
                      } collaborator${
                        onlineUsers.length === 1
                          ? ""
                          : "s"
                      } connected to this workspace.`

                : "Real-time collaboration will resume when the connection is restored."

              }


            </p>


          </div>


        </div>


      )}


    </section>


  );


}