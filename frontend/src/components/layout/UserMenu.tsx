import { Link, useNavigate } from "react-router"
import { ChevronDown, ChevronRight, LogOut, Settings } from "lucide-react"

import { Avatar } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuthStore } from "@/stores/auth.store"
import { cn } from "@/lib/utils"

/**
 * Who is signed in, and the only way to end the session.
 *
 * Rebuilt as a glassmorphism card: a gradient accent bar at the top, a
 * profile header with avatar + name + email + role badge, then Settings
 * and a clearly separated destructive Sign out.
 *
 * Every interactive row lifts on hover and presses on active, so the menu
 * feels tactile rather than flat. The trigger is a pill that scales slightly
 * on hover and glows when focused.
 */
export default function UserMenu() {
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const navigate = useNavigate()

  const name = user?.fullName?.trim() || user?.email?.trim() || "Account"
  const role = user?.role || ""

  const signOut = () => {
    logout()
    navigate("/login", { replace: true })
  }

  const roleConfig: Record<string, { label: string; color: string; tint: string }> = {
    "1": { label: "Admin", color: "text-destructive", tint: "bg-destructive/10" },
    "2": { label: "Member", color: "text-primary", tint: "bg-primary/10" },
    "3": { label: "Viewer", color: "text-muted-foreground", tint: "bg-muted/50" },
  }

  const roleInfo = roleConfig[role] || roleConfig["2"]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${name}`}
        render={
          <button
            type="button"
            className={cn(
              "relative flex h-10 max-w-full items-center gap-2.5 rounded-full px-3 py-1.5 pr-2 pl-1",
              "outline-none transition-all duration-200 ease-out",
              "hover:bg-surface-muted hover:scale-[1.02]",
              "focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:z-10",
              "group"
            )}
          />
        }
      >
        <Avatar name={name} size="md" ring />

        <span
          className={cn(
            "hidden min-w-0 truncate text-sm font-semibold tracking-tight text-foreground",
            "group-hover:text-primary transition-colors duration-200",
            "md:inline"
          )}
        >
          {name}
        </span>

        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground",
            "group-hover:text-primary transition-colors duration-200"
          )}
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className={cn(
          "w-80 rounded-2xl border border-border/60 bg-popover/90 p-0 text-popover-foreground shadow-2xl backdrop-blur-xl",
          "ring-1 ring-border/50",
          "animate-in fade-in zoom-in-95 duration-200 ease-out"
        )}
      >
        {/* Gradient accent bar across the top */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-primary via-accent-indigo to-primary"
        />

        {/* Profile header: avatar, name, email, role badge */}
        <DropdownMenuGroup>
          <DropdownMenuLabel className="p-0">
            <div className="flex flex-col gap-1 px-5 py-4">
              <div className="flex items-center gap-3">
                <Avatar name={name} size="lg" ring />
                <div className="flex flex-col min-w-0">
                  <span className="block truncate text-base font-semibold tracking-tight text-foreground">
                    {name}
                  </span>
                  {user?.email ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  ) : null}
                </div>
                <span
                  className={cn(
                    "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                    roleInfo.tint,
                    " ",
                    roleInfo.color
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-current opacity-80"
                  />
                  {roleInfo.label}
                </span>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="my-1" />

        {/* Settings — navigates to /settings */}
        <DropdownMenuItem
          render={<Link to="/settings" />}
          className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium",
            "transition-all duration-200 ease-out",
            "hover:bg-surface-muted hover:text-foreground",
            "focus:bg-surface-muted focus:text-foreground",
            "active:scale-[0.98]"
          )}
        >
          <Settings className="size-4 shrink-0" />
          Settings
          <ChevronRight
            aria-hidden="true"
            className="ml-auto size-3.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors"
          />
        </DropdownMenuItem>

        {/* Sign out — destructive, clearly separated */}
        <DropdownMenuItem
          variant="destructive"
          onClick={signOut}
          className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium",
            "transition-all duration-200 ease-out",
            "hover:bg-destructive/10 hover:text-destructive",
            "focus:bg-destructive/10 focus:text-destructive",
            "active:scale-[0.98]"
          )}
        >
          <LogOut className="size-4 shrink-0" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
