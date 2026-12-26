import { useState } from "react"
import { CheckIcon, CopyIcon, DownloadIcon, MessageCircleIcon, ShieldCheckIcon, UsersIcon } from "lucide-react"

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
import type { BellState } from "@/lib/bell"

function accountAddress(state: BellState): string {
  const username = state.account?.username ?? "you"
  if (!state.serverUrl) return username + "@cloud.bell"
  try {
    return username + "@" + new URL(state.serverUrl).hostname
  } catch {
    return username + "@cloud.bell"
  }
}

export function SetupScreen({
  state,
  onAddContact,
  onComplete,
  canInstall,
  installed,
  onInstall,
}: {
  state: BellState
  onAddContact: (username: string) => Promise<string | null>
  onComplete: () => Promise<void>
  canInstall: boolean
  installed: boolean
  onInstall: () => Promise<void>
}) {
  const [friendName, setFriendName] = useState("")
  const [friendBusy, setFriendBusy] = useState(false)
  const [friendMessage, setFriendMessage] = useState("")
  const [friendError, setFriendError] = useState("")
  const [copied, setCopied] = useState(false)
  const [finishing, setFinishing] = useState(false)

  const address = accountAddress(state)
  const username = state.account?.username ?? ""

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address)
    } catch {
      // The address stays selectable in the code block.
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  async function addFriend() {
    const name = friendName.trim().toLowerCase().split("@")[0]
    if (!name || friendBusy) return
    setFriendBusy(true)
    setFriendError("")
    setFriendMessage("")
    const error = await onAddContact(name)
    setFriendBusy(false)
    if (error) {
      setFriendError(error)
      return
    }
    setFriendName("")
    setFriendMessage("Added " + name + ".")
  }

  async function finish() {
    if (finishing) return
    setFinishing(true)
    await onComplete()
    setFinishing(false)
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 pb-4">
      <div className="flex flex-col gap-1">
        <Badge variant="secondary" className="w-fit">
          <ShieldCheckIcon className="size-3" />
          Account ready
        </Badge>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome, {username}</h1>
        <p className="text-sm text-muted-foreground">
          Your keys are on this device. Finish these quick steps to start using Bell.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircleIcon className="size-4 text-muted-foreground" />
            Your Bell address
          </CardTitle>
          <CardDescription>Share this address so friends can find you.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2.5">
            <code className="min-w-0 flex-1 truncate font-mono text-sm">{address}</code>
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => void copyAddress()}>
              {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UsersIcon className="size-4 text-muted-foreground" />
            Add a friend
          </CardTitle>
          <CardDescription>Enter their username, then tap Accept. gabz is already added.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              void addFriend()
            }}
          >
            <input
              className="min-w-0 flex-1 rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
              value={friendName}
              onChange={(event) => setFriendName(event.target.value)}
              placeholder="username"
              aria-label="Friend username"
              autoCapitalize="none"
              autoCorrect="off"
            />
            <Button type="submit" size="sm" className="shrink-0" disabled={friendBusy || !friendName.trim()}>
              {friendBusy ? "Adding…" : "Accept"}
            </Button>
          </form>
          {friendError ? <p className="text-sm text-destructive">{friendError}</p> : null}
          {friendMessage ? <p className="text-sm text-muted-foreground">{friendMessage}</p> : null}
          {state.contacts.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span className="text-xs text-muted-foreground">Your contacts</span>
              <div className="flex flex-col gap-2">
                {state.contacts.map((contact) => (
                  <div key={contact.userId} className="flex items-center gap-2 rounded-lg border p-2">
                    <Avatar className="size-8">
                      <AvatarFallback>{contact.username.slice(0, 1).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{contact.username}</span>
                    <Badge variant="secondary">Added</Badge>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DownloadIcon className="size-4 text-muted-foreground" />
            Install Bell
          </CardTitle>
          <CardDescription>Add Bell to your home screen for a full-screen app.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {installed ? (
            <p className="text-sm text-muted-foreground">Bell is open as an installed app.</p>
          ) : canInstall ? (
            <Button variant="outline" className="w-fit" onClick={() => void onInstall()}>
              <DownloadIcon data-icon="inline-start" />
              Install Bell
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              On iPhone: tap Share, then Add to Home Screen. On Android or Chrome: open the browser menu,
              then tap Install app.
            </p>
          )}
        </CardContent>
      </Card>

      <Button size="lg" onClick={() => void finish()} disabled={finishing}>
        <ShieldCheckIcon data-icon="inline-start" />
        {finishing ? "Please wait…" : "Start chatting"}
      </Button>
    </div>
  )
}
