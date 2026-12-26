import { useState } from "react"
import {
  ArrowLeftIcon,
  CheckIcon,
  HashIcon,
  LayoutGridIcon,
  MailIcon,
  PlusIcon,
  SendIcon,
  UserPlusIcon,
  Volume2Icon,
  XIcon,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import {
  addSpaceChannel,
  deleteSpace,
  deleteSpaceChannel,
  addSpaceChatMessage,
  createSpace,
  joinSpaceByCode,
  type BellState,
  type Invite,
  type Space,
  type SpaceChannel,
} from "@/lib/bell"

export type SpaceFilter = "invites" | "mine" | "explore" | "joined"

function makeId(): string {
  return Math.random().toString(36).slice(2, 8)
}

function isMine(state: BellState, space: Space): boolean {
  const me = state.account?.username
  if (!me) return false
  return space.owner ? space.owner === me : space.members.length <= 1
}

export function SpacesPanel({
  state,
  onApply,
  filter,
  onSendInvite,
  onAcceptInvite,
  onDeclineInvite,
}: {
  state: BellState
  onApply: (next: BellState) => void
  filter: SpaceFilter
  onSendInvite: (space: Space, username: string) => Promise<string | null>
  onAcceptInvite: (invite: Invite) => Promise<void>
  onDeclineInvite: (invite: Invite) => Promise<void>
}) {
  const [selectedId, setSelectedId] = useState<string | null>(state.spaces[0]?.id ?? null)
  const [view, setView] = useState<"list" | "space">("list")
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState("")
  const [newDesc, setNewDesc] = useState("")
  const [joinCode, setJoinCode] = useState("")
  const [joinError, setJoinError] = useState("")
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null)
  const [chatDraft, setChatDraft] = useState("")
  const [channelName, setChannelName] = useState("")
  const [channelType, setChannelType] = useState<SpaceChannel["type"]>("chat")
  const [inviteTarget, setInviteTarget] = useState("")
  const [inviteMessage, setInviteMessage] = useState("")
  const [inviteError, setInviteError] = useState("")
  const [workingId, setWorkingId] = useState<string | null>(null)

  const space = state.spaces.find((s) => s.id === selectedId) ?? null
  const spaceInvites = state.invites.filter((i) => i.kind === "space")
  const mine = state.spaces.filter((s) => isMine(state, s))
  const joined = state.spaces.filter((s) => !isMine(state, s))

  function openSpace(id: string) {
    setSelectedId(id)
    setView("space")
    setInviteTarget("")
    setInviteMessage("")
    setInviteError("")
    const sp = state.spaces.find((s) => s.id === id)
    setActiveChannelId(sp?.channels[0]?.id ?? null)
  }

  function handleCreate() {
    if (!newName.trim()) return
    const next = createSpace(state, newName, newDesc)
    const created = next.spaces[0]
    setNewName("")
    setNewDesc("")
    setCreating(false)
    if (created) openSpace(created.id)
    onApply(next)
  }

  function handleJoin() {
    setJoinError("")
    const r = joinSpaceByCode(state, joinCode)
    if (r.error) {
      setJoinError(r.error)
      return
    }
    setJoinCode("")
    const joinedSpace = r.state.spaces[0]
    onApply(r.state)
    if (joinedSpace) openSpace(joinedSpace.id)
  }

  function handleAddChannel() {
    if (!space || !channelName.trim()) return
    const next = addSpaceChannel(state, space.id, channelName, channelType)
    onApply(next)
    setChannelName("")
  }

  function handleChatSend() {
    if (!space || !activeChannelId || !chatDraft.trim()) return
    const author = state.account?.username ?? "you"
    const msg = {
      id: makeId(),
      contact: activeChannelId,
      from: "me" as const,
      kind: "text" as const,
      text: author + ": " + chatDraft.trim(),
      at: Date.now(),
    }
    onApply(addSpaceChatMessage(state, space.id, activeChannelId, msg))
    setChatDraft("")
  }

  async function handleInvite() {
    if (!space || !inviteTarget.trim()) return
    setInviteError("")
    setInviteMessage("")
    const error = await onSendInvite(space, inviteTarget)
    if (error) {
      setInviteError(error)
      return
    }
    setInviteMessage("Invite sent to " + inviteTarget.trim().toLowerCase() + ".")
    setInviteTarget("")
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

  if (view === "list") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        {filter === "invites" ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MailIcon className="size-4 text-muted-foreground" />
                Space invites
                {spaceInvites.length > 0 ? (
                  <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                    {spaceInvites.length}
                  </span>
                ) : null}
              </CardTitle>
              <CardDescription>Accept an invite to join the space.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {spaceInvites.length === 0 ? (
                <p className="text-sm text-muted-foreground">No space invites.</p>
              ) : (
                spaceInvites.map((invite) => (
                  <div key={invite.id} className="flex items-center gap-2 rounded-lg border p-2">
                    <Avatar className="size-8">
                      <AvatarFallback>{(invite.space?.name ?? invite.fromUsername).slice(0, 1).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{invite.space?.name ?? "Space"}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        Invite from {invite.fromUsername}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      className="shrink-0"
                      disabled={workingId === invite.id}
                      onClick={() => void handleAccept(invite)}
                    >
                      <CheckIcon data-icon="inline-start" />
                      Join
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      disabled={workingId === invite.id}
                      onClick={() => void handleDecline(invite)}
                      aria-label="Decline space invite"
                    >
                      <XIcon />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        ) : null}

        {filter === "explore" ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LayoutGridIcon className="size-4 text-muted-foreground" />
                Explore spaces
              </CardTitle>
              <CardDescription>Join a space with a code, or share your code with friends.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex w-full min-w-0 items-center gap-2">
                <input
                  className="min-w-0 flex-1 rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Join code"
                  aria-label="Join code"
                  autoCapitalize="none"
                  autoCorrect="off"
                />
                <Button variant="outline" size="sm" className="shrink-0" onClick={handleJoin}>
                  Join
                </Button>
              </div>
              {joinError ? <p className="text-sm text-destructive">{joinError}</p> : null}
              {mine.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <span className="text-xs text-muted-foreground">Your space codes</span>
                  {mine.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => openSpace(s.id)}
                      className="flex items-center gap-2 rounded-lg border p-2 text-left hover:bg-muted/60"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
                      <Badge variant="outline" className="font-mono text-[10px]">{s.code}</Badge>
                    </button>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {filter === "mine" || filter === "joined" ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <LayoutGridIcon className="size-4 text-muted-foreground" />
                  {filter === "mine" ? "My spaces" : "Joined spaces"}
                </CardTitle>
                {filter === "mine" ? (
                  <Button size="sm" onClick={() => setCreating((v) => !v)}>
                    <PlusIcon data-icon="inline-start" />
                    Create
                  </Button>
                ) : null}
              </div>
              <CardDescription>
                {filter === "mine"
                  ? "Spaces you made. Invite a contact to a space."
                  : "Spaces that other people invited you to."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {creating ? (
                <div className="flex flex-col gap-2 rounded-lg border p-3">
                  <input
                    className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Space name"
                    aria-label="Space name"
                  />
                  <Textarea
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Description"
                    rows={2}
                    aria-label="Space description"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={handleCreate} disabled={!newName.trim()}>
                      Create
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setCreating(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}

              {(filter === "mine" ? mine : joined).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {filter === "mine"
                    ? "No spaces yet. Create one."
                    : "No joined spaces yet. Accept an invite in Invites."}
                </p>
              ) : (
                (filter === "mine" ? mine : joined).map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-col gap-2 rounded-lg border p-3"
                  >
                    <button
                      onClick={() => openSpace(s.id)}
                      className="flex flex-col gap-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <Avatar className="size-8">
                          <AvatarFallback>{s.name.slice(0, 1).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <span className="truncate text-sm font-medium">{s.name}</span>
                        {!isMine(state, s) && s.owner ? (
                          <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">by {s.owner}</span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{s.description || "No description"}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className="font-mono text-[10px]">{s.code}</Badge>
                        <span className="text-[10px] text-muted-foreground">{s.channels.length} channels</span>
                      </div>
                    </button>
                    {isMine(state, s) ? (
                      <div className="flex items-center gap-2">
                        <input
                          className="min-w-0 flex-1 rounded-md border bg-background px-2.5 py-1.5 text-base sm:text-sm"
                          value={selectedId === s.id ? inviteTarget : ""}
                          onFocus={() => setSelectedId(s.id)}
                          onChange={(e) => {
                            setSelectedId(s.id)
                            setInviteTarget(e.target.value)
                          }}
                          placeholder="Invite a username"
                          aria-label={"Invite a contact to " + s.name}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="shrink-0"
                          disabled={selectedId !== s.id || !inviteTarget.trim()}
                          onClick={() => {
                            setSelectedId(s.id)
                            void handleInvite()
                          }}
                        >
                          <UserPlusIcon data-icon="inline-start" />
                          Invite
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="shrink-0"
                          onClick={() => onApply(deleteSpace(state, s.id))}
                        >
                          Delete
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
              {inviteError ? <p className="text-sm text-destructive">{inviteError}</p> : null}
              {inviteMessage ? <p className="text-sm text-muted-foreground">{inviteMessage}</p> : null}
            </CardContent>
          </Card>
        ) : null}
      </div>
    )
  }

  if (!space) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-sm text-muted-foreground">Space not found.</p>
      </div>
    )
  }

  const channel = space.channels.find((c) => c.id === activeChannelId) ?? space.channels[0]

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden sm:flex-row">
      <aside className="flex max-h-56 w-full shrink-0 flex-col gap-2 overflow-y-auto rounded-lg border p-2 sm:max-h-none sm:w-56">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted-foreground">Channels</span>
          <Button variant="ghost" size="sm" onClick={() => setView("list")} aria-label="Back to spaces list">
            <ArrowLeftIcon data-icon="inline-start" />
            Back
          </Button>
        </div>
        {space.channels.map((c) => (
          <div key={c.id} className="flex items-center gap-1">
            <button
              onClick={() => setActiveChannelId(c.id)}
              className={
                "flex flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm " +
                (c.id === channel?.id ? "bg-muted" : "hover:bg-muted/60")
              }
            >
              {c.type === "voice" ? <Volume2Icon className="size-4 text-muted-foreground" /> : <HashIcon className="size-4 text-muted-foreground" />}
              <span className="truncate">{c.name}</span>
            </button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onApply(deleteSpaceChannel(state, space.id, c.id))}
            >
              <XIcon className="size-3" />
            </Button>
          </div>
        ))}
        <div className="mt-2 flex flex-col gap-2 rounded-lg border p-2">
          <input
            className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
            value={channelName}
            onChange={(e) => setChannelName(e.target.value)}
            placeholder="new-channel"
            aria-label="New channel name"
          />
          <select
            className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
            aria-label="Channel type"
            value={channelType}
            onChange={(e) => setChannelType(e.target.value as SpaceChannel["type"])}
          >
            <option value="chat">chat</option>
            <option value="voice">voice</option>
          </select>
          <Button size="sm" onClick={handleAddChannel} disabled={!channelName.trim()}>
            <PlusIcon data-icon="inline-start" />
            Add
          </Button>
        </div>
      </aside>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
        <div className="flex items-center gap-2">
          <span className="text-base font-semibold">{space.name}</span>
          <Badge variant="outline" className="font-mono text-[10px]">{space.code}</Badge>
        </div>
        <Card className="flex min-h-0 flex-1 flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HashIcon className="size-4 text-muted-foreground" />
              {channel?.name ?? "channel"}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border p-3">
              {(channel ? space.chatByChannel[channel.id] ?? [] : []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No messages yet.</p>
              ) : (
                (channel ? space.chatByChannel[channel.id] ?? [] : []).map((m) => (
                  <div key={m.id} className="mb-2 text-sm">
                    {m.text}
                  </div>
                ))
              )}
            </div>
            <div className="flex items-end gap-2">
              <Textarea
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder="Message..."
                rows={1}
                className="min-h-9 flex-1 resize-none"
              />
              <Button onClick={handleChatSend} disabled={!chatDraft.trim()} aria-label="Send channel message" className="shrink-0 px-2.5 sm:px-3">
                <SendIcon data-icon="inline-start" />
                <span className="hidden sm:inline">Send</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
