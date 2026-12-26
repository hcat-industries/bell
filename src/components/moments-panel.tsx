import { useState } from "react"
import { CheckIcon, ClockIcon, CopyIcon, GlobeIcon, LockIcon, SparklesIcon, UsersIcon } from "lucide-react"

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
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  momentLink,
  type BellState,
  type StoredMoment,
} from "@/lib/bell"
import type { MomentAudience } from "@talkalot/core"

function hoursLeft(expiresAt: number): string {
  const ms = Math.max(0, expiresAt - Date.now())
  const hours = ms / 3_600_000
  if (hours >= 1) return `${Math.floor(hours)}h left`
  return `${Math.max(1, Math.round(hours * 60))}m left`
}

function MomentCard({ item }: { item: StoredMoment }) {
  const [copied, setCopied] = useState(false)
  const link = momentLink(item)

  async function copyLink() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
    } catch {
      // The link stays selectable in the code block.
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Avatar className="size-8">
            <AvatarFallback>A</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col">
            <CardTitle>You</CardTitle>
            <span className="text-xs text-muted-foreground">
              {new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
          <Badge variant={item.audience === "everyone" ? "default" : "secondary"}>
            {item.audience === "everyone" ? (
              <GlobeIcon className="size-3" />
            ) : (
              <UsersIcon className="size-3" />
            )}
            {item.audience === "everyone" ? "Everyone" : "Contacts"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{item.text}</p>
        <Separator />
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            <LockIcon className="size-3" />
                          {item.audience === "everyone" ? "Sealed · key in link" : "Your contacts can read it"}
          </Badge>
          <Badge variant="outline">
            <ClockIcon className="size-3" />
            {hoursLeft(item.expiresAt)}
          </Badge>
        </div>
        {link ? (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Share link (holds the key)</span>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-2 py-1 font-mono text-xs">
                {link}
              </code>
              <Button variant="outline" size="sm" onClick={() => void copyLink()} aria-label="Copy Moment share link">
                {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function MomentsPanel({
  state,
  onCreate,
}: {
  state: BellState
  onCreate: (text: string, audience: MomentAudience) => Promise<void>
}) {
  const [draft, setDraft] = useState("")
  const [audience, setAudience] = useState<MomentAudience>("contacts")
  const [error, setError] = useState("")
  const moments = state.moments

  async function post() {
    try {
      await onCreate(draft, audience)
      setDraft("")
      setError("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post the Moment.")
    }
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SparklesIcon className="size-4 text-muted-foreground" />
              New Moment
              <Badge variant="secondary">beta</Badge>
            </CardTitle>
            <CardDescription>
              A short post that expires after 48 hours. The text is sealed on your device. A Relay
              would only get the sealed record.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="What is happening?"
              rows={3}
              aria-label="Moment text"
            />
            <div className="flex flex-wrap items-center gap-2">
              <ToggleGroup
                value={[audience]}
                onValueChange={(values: unknown[]) => {
                  const next = values[0]
                  setAudience(next === "everyone" ? "everyone" : "contacts")
                }}
                variant="outline"
                size="sm"
                aria-label="Moment audience"
              >
                <ToggleGroupItem value="contacts" aria-label="Share with contacts">
                  <UsersIcon data-icon="inline-start" />
                  Contacts
                </ToggleGroupItem>
                <ToggleGroupItem value="everyone" aria-label="Share with everyone">
                  <GlobeIcon data-icon="inline-start" />
                  Everyone
                </ToggleGroupItem>
              </ToggleGroup>
              <Button onClick={() => void post()} disabled={!draft.trim()}>
                <SparklesIcon data-icon="inline-start" />
                Post Moment
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {audience === "contacts"
                ? "Contacts: only your contacts get a wrapped key. Others see sealed bytes."
                : "Everyone: the record is sealed and anyone with the share link can open it."}
            </p>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </CardContent>
        </Card>

        {moments.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
              <div className="flex size-11 items-center justify-center rounded-full bg-muted">
                <SparklesIcon className="size-5 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">No Moments yet</p>
              <p className="max-w-xs text-sm text-muted-foreground">
                Post one above. It stays on this device and expires on its own.
              </p>
            </CardContent>
          </Card>
        ) : (
          moments.map((item) => <MomentCard key={item.sealed.slice(0, 40) + item.createdAt} item={item} />)
        )}
      </div>
    </div>
  )
}
