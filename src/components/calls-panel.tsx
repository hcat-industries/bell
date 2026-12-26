import { useState } from "react"
import { PhoneCallIcon, PhoneIcon, PhoneMissedIcon } from "lucide-react"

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
import { CallMiniWindow } from "@/components/call-mini"
import { VoiceCall } from "@/components/voice-call"
import { recordCall, type BellState } from "@/lib/bell"

export type CallFilter = "missed" | "ongoing" | "new"

function formatTime(at: number): string {
  return new Date(at).toLocaleString()
}

export function CallsPanel({
  state,
  onApply,
  filter,
}: {
  state: BellState
  onApply: (next: BellState) => void
  filter: CallFilter
}) {
  const [selected, setSelected] = useState<string | null>(state.contacts[0]?.username ?? null)
  const [calling, setCalling] = useState<string | null>(null)

  const missed = state.callHistory.filter((c) => c.missed)
  const newer = state.callHistory.filter((c) => c.at > state.callsSeenAt)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      {filter === "missed" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PhoneMissedIcon className="size-4 text-muted-foreground" />
              Missed calls
              <Badge variant="destructive" className="ml-auto">{missed.length}</Badge>
            </CardTitle>
            <CardDescription>Calls you did not answer.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {missed.length === 0 ? (
              <p className="text-sm text-muted-foreground">No missed calls.</p>
            ) : (
              missed.map((c) => (
                <div key={c.id} className="flex items-center gap-3 rounded-lg border p-2">
                  <Avatar className="size-8">
                    <AvatarFallback>{c.username.slice(0, 1).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{c.username}</div>
                    <div className="text-xs text-muted-foreground">{formatTime(c.at)}</div>
                  </div>
                  <Badge variant="destructive">Missed</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {filter === "ongoing" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PhoneCallIcon className="size-4 text-muted-foreground" />
              Ongoing
            </CardTitle>
            <CardDescription>The call that is active now.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {calling ? (
              <div className="flex items-center gap-3 rounded-lg border p-2">
                <Avatar className="size-8">
                  <AvatarFallback>{calling.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{calling}</div>
                  <div className="text-xs text-muted-foreground">In a call</div>
                </div>
                <Badge variant="secondary">Ongoing</Badge>
                <Button variant="destructive" size="sm" onClick={() => setCalling(null)}>
                  End
                </Button>
              </div>
            ) : selected && !calling ? (
              <VoiceCall
                state={state}
                contactUsername={selected}
                onStart={(name) => {
                  setCalling(name)
                  onApply(recordCall(state, name, false))
                }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">No ongoing call. Pick a contact to call.</p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {filter === "new" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PhoneIcon className="size-4 text-muted-foreground" />
              New calls
              <Badge variant="secondary" className="ml-auto">{newer.length}</Badge>
            </CardTitle>
            <CardDescription>Calls since you last opened Calls.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {newer.length === 0 ? (
              <p className="text-sm text-muted-foreground">No new calls.</p>
            ) : (
              newer.map((c) => (
                <div key={c.id} className="flex items-center gap-3 rounded-lg border p-2">
                  <Avatar className="size-8">
                    <AvatarFallback>{c.username.slice(0, 1).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{c.username}</div>
                    <div className="text-xs text-muted-foreground">{formatTime(c.at)}</div>
                  </div>
                  <Badge variant={c.missed ? "destructive" : "secondary"}>
                    {c.missed ? "Missed" : "New"}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PhoneIcon className="size-4 text-muted-foreground" />
            Call a contact
          </CardTitle>
          <CardDescription>Click a contact to open a call window.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {state.contacts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Add a contact in Contacts first.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {state.contacts.map((c) => (
                <button
                  key={c.username}
                  onClick={() => {
                    setSelected(c.username)
                    setCalling(c.username)
                    onApply(recordCall(state, c.username, false))
                  }}
                  className={
                    "flex items-center gap-3 rounded-lg border p-2 text-left " +
                    (selected === c.username ? "bg-muted" : "hover:bg-muted/60")
                  }
                >
                  <Avatar className="size-9">
                    <AvatarFallback>{c.username.slice(0, 1).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 text-sm font-medium">{c.username}</div>
                  <span className="text-xs text-muted-foreground">Tap to call</span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {calling ? <CallMiniWindow username={calling} onClose={() => setCalling(null)} /> : null}
    </div>
  )
}
