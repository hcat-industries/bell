import { useState } from "react"
import { CheckIcon, MailIcon, PencilIcon, UserPlusIcon, UsersIcon, XIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  contactName,
  findBot,
  type BellState,
  type Contact,
  type Invite,
} from "@/lib/bell"

export function ContactsPanel({
  state,
  mode = "all",
  onOpenChat,
  onSendInvite,
  onSetNickname,
  onAcceptInvite,
  onDeclineInvite,
}: {
  state: BellState
  mode?: "all" | "contacts" | "invites"
  onOpenChat: (username: string) => void
  onSendInvite: (username: string, nickname: string) => Promise<string | null>
  onSetNickname: (username: string, nickname: string) => void
  onAcceptInvite: (invite: Invite) => Promise<void>
  onDeclineInvite: (invite: Invite) => Promise<void>
}) {
  const [inviteName, setInviteName] = useState("")
  const [inviteNick, setInviteNick] = useState("")
  const [inviteError, setInviteError] = useState("")
  const [inviteMessage, setInviteMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [nickDraft, setNickDraft] = useState("")
  const [workingId, setWorkingId] = useState<string | null>(null)

  const invites = state.invites.filter((i) => i.kind === "contact")

  async function sendInvite() {
    if (busy) return
    const name = inviteName.trim().toLowerCase().split("@")[0]
    if (!name) return
    setBusy(true)
    setInviteError("")
    setInviteMessage("")
    const error = await onSendInvite(name, inviteNick)
    setBusy(false)
    if (error) {
      setInviteError(error)
      return
    }
    setInviteName("")
    setInviteNick("")
    setInviteMessage("Invite sent to " + name + ".")
  }

  async function handleAccept(invite: Invite) {
    setWorkingId(invite.id)
    await onAcceptInvite(invite)
    setWorkingId(null)
  }

  async function handleDecline(invite: Invite) {
    setWorkingId(invite.id)
    await onDeclineInvite(invite)
    setWorkingId(null)
  }

  function startNickname(contact: Contact) {
    setEditing(contact.username)
    setNickDraft(contact.nickname ?? "")
  }

  function saveNickname(username: string) {
    onSetNickname(username, nickDraft)
    setEditing(null)
    setNickDraft("")
  }

  return (
    <>
      {mode !== "contacts" ? (
      <Card size="sm" className="shrink-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MailIcon className="size-4 text-muted-foreground" />
            Invites
            {invites.length > 0 ? (
              <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                {invites.length}
              </span>
            ) : null}
          </CardTitle>
          <CardDescription>Accept an invite to add a contact.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {invites.length === 0 ? (
            <p className="text-xs text-muted-foreground">No pending invites.</p>
          ) : (
            invites.map((invite) => (
              <div key={invite.id} className="flex items-center gap-2 rounded-lg border p-2">
                <Avatar className="size-8">
                  <AvatarFallback>{invite.fromUsername.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{invite.fromUsername}</div>
                  <div className="truncate text-xs text-muted-foreground">Wants to chat</div>
                </div>
                <Button
                  size="sm"
                  className="shrink-0"
                  disabled={workingId === invite.id}
                  onClick={() => void handleAccept(invite)}
                >
                  <CheckIcon data-icon="inline-start" />
                  Accept
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  disabled={workingId === invite.id}
                  onClick={() => void handleDecline(invite)}
                  aria-label="Decline invite"
                >
                  <XIcon />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
      ) : null}

      {mode !== "invites" ? (
      <Card size="sm" className="shrink-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersIcon className="size-4 text-muted-foreground" />
            Contacts
            <Badge variant="outline" className="ml-auto">{state.contacts.length}</Badge>
          </CardTitle>
          <CardDescription>Enter a username and send an invite.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              void sendInvite()
            }}
          >
            <input
              className="min-w-0 rounded-md border bg-background px-2.5 py-2 text-base sm:py-1 sm:text-sm"
              value={inviteName}
              autoCapitalize="none"
              autoCorrect="off"
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Username"
              aria-label="Invite username"
            />
            <div className="flex items-center gap-2">
              <input
                className="min-w-0 flex-1 rounded-md border bg-background px-2.5 py-2 text-base sm:py-1 sm:text-sm"
                value={inviteNick}
                onChange={(e) => setInviteNick(e.target.value)}
                placeholder="Nickname (optional)"
                aria-label="Invite nickname"
              />
              <Button type="submit" size="sm" className="shrink-0" disabled={busy || !inviteName.trim()}>
                <UserPlusIcon data-icon="inline-start" />
                {busy ? "…" : "Invite"}
              </Button>
            </div>
          </form>
          {inviteError ? <p className="text-xs text-destructive">{inviteError}</p> : null}
          {inviteMessage ? <p className="text-xs text-muted-foreground">{inviteMessage}</p> : null}

          {state.contacts.length === 0 ? (
            <p className="text-xs text-muted-foreground">No contacts yet.</p>
          ) : (
            state.contacts.map((c) => {
              const bot = findBot(state, c.username)
              const isBot = Boolean(bot)
              const display = contactName(state, c)
              return (
                <div key={c.username} className="flex flex-col gap-1 rounded-lg border p-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      onClick={() => onOpenChat(c.username)}
                    >
                      <Avatar className="size-8">
                        {isBot && bot?.avatar ? <AvatarImage src={bot.avatar} alt={display} /> : null}
                        <AvatarFallback>{display.slice(0, 1).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{display}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {display === c.username ? "Contact" : c.username}
                        </span>
                      </span>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0"
                      onClick={() => startNickname(c)}
                      aria-label={"Set nickname for " + c.username}
                    >
                      <PencilIcon className="size-4" />
                    </Button>
                  </div>
                  {editing === c.username ? (
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(event) => {
                        event.preventDefault()
                        saveNickname(c.username)
                      }}
                    >
                      <input
                        className="min-w-0 flex-1 rounded-md border bg-background px-2 py-1.5 text-base sm:text-sm"
                        value={nickDraft}
                        onChange={(e) => setNickDraft(e.target.value)}
                        placeholder="Nickname"
                        aria-label="Contact nickname"
                        autoFocus
                      />
                      <Button type="submit" size="sm" className="shrink-0">Save</Button>
                    </form>
                  ) : null}
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
      ) : null}
    </>
  )
}
