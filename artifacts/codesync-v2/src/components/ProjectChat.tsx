import {
  MessageCircle,
  Send,
  Users,
  X,
} from "lucide-react";

import {
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import "./ProjectChat.css";


export type ProjectChatUser = {
  id: string;
  name: string;
  username?: string;
  avatarUrl?: string | null;
};


export type ProjectChatMessage = {
  id: string;
  projectId: string;
  user: ProjectChatUser;
  message: string;
  createdAt: string;
};


type ProjectChatProps = {
  projectId: string;

  currentUserId: string | null;

  messages: ProjectChatMessage[];

  onlineUsers: ProjectChatUser[];

  onSendMessage: (
    message: string
  ) => void;

  onClose: () => void;
};


function getInitials(
  name: string
) {

  const parts =
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean);


  if (
    parts.length === 0
  ) {

    return "?";

  }


  return parts
    .slice(0, 2)
    .map(
      (part) =>
        part.charAt(0).toUpperCase()
    )
    .join("");

}


function formatMessageTime(
  value: string
) {

  const date =
    new Date(value);


  if (
    Number.isNaN(
      date.getTime()
    )
  ) {

    return "";

  }


  return date.toLocaleTimeString(
    [],
    {
      hour:
        "2-digit",

      minute:
        "2-digit",
    }
  );

}


export default function ProjectChat({

  projectId,

  currentUserId,

  messages,

  onlineUsers,

  onSendMessage,

  onClose,

}: ProjectChatProps) {


  const [
    message,
    setMessage,
  ] =
    useState("");


  const messagesEndRef =
    useRef<HTMLDivElement | null>(
      null
    );


  const sortedMessages =
    useMemo(
      () => {

        return [
          ...messages,
        ].sort(
          (
            first,
            second
          ) =>
            new Date(
              first.createdAt
            ).getTime()
            -
            new Date(
              second.createdAt
            ).getTime()
        );

      },
      [
        messages,
      ]
    );


  useEffect(
    () => {

      messagesEndRef
        .current
        ?.scrollIntoView({
          behavior:
            "smooth",
        });

    },
    [
      sortedMessages.length,
    ]
  );


  const handleSubmit =
    (
      event: FormEvent<HTMLFormElement>
    ) => {

      event.preventDefault();


      const trimmedMessage =
        message.trim();


      if (
        !trimmedMessage
      ) {

        return;

      }


      onSendMessage(
        trimmedMessage
      );


      setMessage("");

    };


  return (

    <aside
      className="project-chat-panel"
    >


      {/* HEADER */}

      <div
        className="project-chat-header"
      >


        <div
          className="project-chat-title"
        >


          <div
            className="project-chat-title-icon"
          >

            <MessageCircle
              size={18}
            />

          </div>


          <div>


            <span>
              PROJECT CHAT
            </span>


            <small>

              {onlineUsers.length}
              {" "}
              collaborator
              {onlineUsers.length === 1
                ? ""
                : "s"}
              {" "}
              online

            </small>


          </div>


        </div>


        <button
          type="button"
          className="project-chat-close"
          onClick={onClose}
          aria-label="Close Project Chat"
        >

          <X
            size={17}
          />

        </button>


      </div>


      {/* ONLINE USERS */}

      <div
        className="project-chat-online"
      >


        <div
          className="project-chat-online-heading"
        >


          <Users
            size={14}
          />


          <span>
            ONLINE NOW
          </span>


          <strong>
            {onlineUsers.length}
          </strong>


        </div>


        <div
          className="project-chat-online-users"
        >


          {onlineUsers.length === 0 ? (

            <span
              className="project-chat-no-users"
            >

              No collaborators online

            </span>

          ) : (

            onlineUsers.map(
              (
                user
              ) => (

                <div
                  className="project-chat-user"
                  key={user.id}
                  title={user.name}
                >


                  <div
                    className="project-chat-avatar"
                  >


                    {user.avatarUrl ? (

                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                      />

                    ) : (

                      <span>

                        {getInitials(
                          user.name
                        )}

                      </span>

                    )}


                    <i />


                  </div>


                  <span>

                    {user.name}

                  </span>


                </div>

              )
            )

          )}


        </div>


      </div>


      {/* MESSAGES */}

      <div
        className="project-chat-messages"
      >


        {sortedMessages.length ===
        0 ? (

          <div
            className="project-chat-empty"
          >


            <MessageCircle
              size={34}
            />


            <h3>
              Start the conversation
            </h3>


            <p>

              Discuss ideas, share updates,
              and collaborate with your team.

            </p>


          </div>

        ) : (

          sortedMessages.map(
            (
              chatMessage
            ) => {


              const isOwnMessage =
                chatMessage.user.id ===
                currentUserId;


              return (

                <div
                  className={`project-chat-message ${
                    isOwnMessage
                      ? "project-chat-message-own"
                      : ""
                  }`}
                  key={chatMessage.id}
                >


                  {!isOwnMessage && (

                    <div
                      className="project-chat-message-avatar"
                    >

                      {chatMessage.user.avatarUrl ? (

                        <img
                          src={
                            chatMessage.user
                              .avatarUrl
                          }
                          alt={
                            chatMessage.user
                              .name
                          }
                        />

                      ) : (

                        getInitials(
                          chatMessage.user
                            .name
                        )

                      )}


                    </div>

                  )}


                  <div
                    className="project-chat-message-content"
                  >


                    {!isOwnMessage && (

                      <span
                        className="project-chat-message-name"
                      >

                        {
                          chatMessage.user
                            .name
                        }

                      </span>

                    )}


                    <div
                      className="project-chat-bubble"
                    >

                      {
                        chatMessage.message
                      }

                    </div>


                    <small>

                      {
                        formatMessageTime(
                          chatMessage.createdAt
                        )
                      }

                    </small>


                  </div>


                </div>

              );

            }
          )

        )}


        <div
          ref={messagesEndRef}
        />


      </div>


      {/* INPUT */}

      <form
        className="project-chat-input"
        onSubmit={handleSubmit}
      >


        <input
          value={message}
          onChange={
            (event) =>
              setMessage(
                event.target.value
              )
          }
          placeholder="Message your team..."
          maxLength={1000}
        />


        <button
          type="submit"
          disabled={
            !message.trim()
          }
          aria-label="Send message"
        >

          <Send
            size={17}
          />

        </button>


      </form>


      {/* FOOTER */}

      <div
        className="project-chat-footer"
      >


        <span
          className="project-chat-footer-dot"
        />


        <span>
          REAL-TIME PROJECT CHAT
        </span>


      </div>


    </aside>

  );

}