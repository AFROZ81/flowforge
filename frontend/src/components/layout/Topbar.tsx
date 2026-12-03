import { Link, useLocation } from "react-router"
import { useState } from "react"
import { ChevronRight, Menu, MessageCircle } from "lucide-react"

import OnlineMembers from "@/features/presence/components/OnlineMembers"
import { NotificationBell } from "@/features/notifications"
import { Button } from "@/components/ui/button"
import { describeRoute } from "@/components/layout/navigation"
import UserMenu from "@/components/layout/UserMenu"
import { cn } from "@/lib/utils"
import ChatPanel from "@/features/chat/components/ChatPanel"
import { useAuthStore } from "@/stores/auth.store"
import { useChatStore } from "@/features/chat/store/chat.store"

type TopbarProps = {
  /** Opens the mobile navigation drawer. Hidden at the desktop breakpoint. */
  onMenuClick: () => void
}

export default function Topbar({ onMenuClick }: TopbarProps) {
  const location = useLocation()
  const trail = describeRoute(location.pathname)
  const [chatOpen, setChatOpen] = useState(false)
  const organizationId = useAuthStore((state) => state.user?.organizationId ?? null)
  const unreadCount = useChatStore((state) =>
    organizationId
      ? state.unreadByRoom.get(organizationId)?.unreadCount ?? 0
      : 0
  )

  const closeChat = () => {
    useChatStore.getState().setActiveRoom(null)
    setChatOpen(false)
  }

  const toggleChat = () => {
    if (chatOpen) {
      closeChat()
    } else {
      setChatOpen(true)
    }
  }

  return (
    <>
      <header
        className={cn(
          "relative flex h-[var(--topbar-height)] shrink-0 items-center justify-between gap-3",
          "border-b border-border bg-card/80 px-3 backdrop-blur-md sm:px-4 lg:px-6"
        )}
      >
        {/*
          A themed hairline laid over the border: the bar is the one surface that
          is always on screen, so it carries a hint of the accent instead of a
          flat grey rule. Pointer-events none keeps it out of the way of the
          controls it sits under.
        */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent"
        />

        {/* =================================================
            LEFT — where you are
        ================================================= */}
        <div className="flex min-w-0 items-center gap-1.5">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onMenuClick}
            aria-label="Open navigation"
            className="shrink-0 lg:hidden"
          >
            <Menu />
          </Button>

          {/*
            Ancestors link, the last crumb is the current location. Group labels
            are omitted — the sidebar already shows them beside this bar.
          */}
          <nav aria-label="Breadcrumb" className="min-w-0">
            <ol className="flex min-w-0 items-center gap-1 text-sm">
              {trail.map((crumb, index) => {
                const last = index === trail.length - 1

                return (
                  <li
                    key={`${crumb.label}-${index}`}
                    className="flex min-w-0 items-center gap-1"
                    aria-current={last ? "page" : undefined}
                  >
                    {index > 0 && (
                      <ChevronRight
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground/40"
                      />
                    )}

                    {last || !crumb.href ? (
                      <span
                        className={cn(
                          "truncate",
                          last
                            ? "font-semibold tracking-tight text-foreground"
                            : "text-muted-foreground"
                        )}
                      >
                        {crumb.label}
                      </span>
                    ) : (
                      <Link
                        to={crumb.href}
                        className={cn(
                          "truncate rounded-sm text-muted-foreground underline-offset-2",
                          "outline-none transition-colors hover:text-foreground hover:underline",
                          "focus-visible:ring-3 focus-visible:ring-ring/40"
                        )}
                      >
                        {crumb.label}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ol>
          </nav>
        </div>

        {/* =================================================
            RIGHT — who is here, what needs attention, who you are
        ================================================= */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <OnlineMembers />

          <NotificationBell />

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggleChat}
            aria-label={`${chatOpen ? "Close" : "Open"} chat${
              unreadCount
                ? `, ${unreadCount} unread message${unreadCount === 1 ? "" : "s"}`
                : ""
            }`}
            aria-expanded={chatOpen}
            aria-controls="organization-chat-panel"
            className="shrink-0"
          >
            <span className="relative inline-flex">
              <MessageCircle className="size-4" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-0.5 size-2.5 rounded-full border-2 border-card bg-danger shadow-sm"
                />
              )}
            </span>
          </Button>

          {/* Separates the shared workspace tools from your own account. */}
          <span
            aria-hidden="true"
            className="mx-1 h-6 w-px shrink-0 self-center bg-border"
          />

          <UserMenu />
        </div>
      </header>

      <div
        className={cn(
          "fixed inset-0 z-50 flex items-end justify-end p-3 transition-all duration-200 sm:p-5",
          chatOpen
            ? "visible translate-y-0 opacity-100"
            : "invisible pointer-events-none translate-y-2 opacity-0"
        )}
        aria-hidden={!chatOpen}
        onClick={closeChat}
      >
        <div className="absolute inset-0 z-0 bg-black/25 backdrop-blur-[2px]" />
        <div
          className="relative z-10 flex h-full items-end justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          <ChatPanel
            isOpen={chatOpen}
            onClose={closeChat}
          />
        </div>
      </div>
    </>
  )
}
