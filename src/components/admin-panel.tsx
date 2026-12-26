import { useEffect, useState } from "react"
import { BotIcon, InboxIcon, MegaphoneIcon, PaletteIcon, PlusIcon, RefreshCwIcon, Trash2Icon, UploadIcon, SparklesIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { type BellState } from "@/lib/bell"

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ""))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

interface InboxItem {
  id: string
  fromUsername: string
  toUsername?: string
  text: string
  at: number
  read: boolean
}

interface AdminBot {
  id: string
  username: string
  name: string
  avatar: string
  welcome: string
  help: string
  webhookUrl: string
  official: boolean
}

interface BotUpdate {
  id: string
  botUsername: string
  text: string
  at: number
}

export function AdminPanel({ state, onApply }: { state: BellState; onApply?: (next: BellState) => void }) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState("")
  const [gifKey, setGifKey] = useState("")
  const [aiProvider, setAiProvider] = useState("openai")
  const [aiKey, setAiKey] = useState("")
  const [theme, setTheme] = useState("")
  const [logo, setLogo] = useState("")
  const [background, setBackground] = useState("")
  const [botUsername, setBotUsername] = useState("gabz")
  const [botName, setBotName] = useState("Bell Bot")
  const [botAvatar, setBotAvatar] = useState("")
  const [botWelcome, setBotWelcome] = useState("Welcome to Bell")
  const [botHelp, setBotHelp] = useState("")
  const [inbox, setInbox] = useState<InboxItem[]>([])
  const [inboxError, setInboxError] = useState("")
  const [bots, setBots] = useState<AdminBot[]>([])
  const [newBotUsername, setNewBotUsername] = useState("")
  const [newBotName, setNewBotName] = useState("")
  const [newBotAvatar, setNewBotAvatar] = useState("")
  const [newBotWelcome, setNewBotWelcome] = useState("")
  const [newBotHelp, setNewBotHelp] = useState("")
  const [newBotWebhook, setNewBotWebhook] = useState("")
  const [botMsg, setBotMsg] = useState("")
  const [updates, setUpdates] = useState<BotUpdate[]>([])
  const [updateBot, setUpdateBot] = useState("")
  const [updateText, setUpdateText] = useState("")
  const [updateMsg, setUpdateMsg] = useState("")

  const base = state.serverUrl
  const authHeader = { authorization: "Bearer " + (state.account?.token ?? "") }

  async function loadInbox() {
    try {
      const res = await fetch(base + "/v1/admin/bot/inbox", { headers: authHeader })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "Could not load the bot inbox.")
      setInbox(Array.isArray(data.items) ? data.items : [])
      setInboxError("")
    } catch (e) {
      setInboxError(e instanceof Error ? e.message : "Could not load the bot inbox.")
    }
  }

  async function loadBots() {
    try {
      const res = await fetch(base + "/v1/admin/bots", { headers: authHeader })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "Could not load bots.")
      const list: AdminBot[] = Array.isArray(data.bots) ? data.bots : []
      setBots(list)
      if (!updateBot && list[0]) setUpdateBot(list[0].username)
    } catch (e) {
      setBotMsg(e instanceof Error ? e.message : "Could not load bots.")
    }
  }

  async function loadUpdates() {
    try {
      const res = await fetch(base + "/v1/admin/bot/updates", { headers: authHeader })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "Could not load updates.")
      setUpdates(Array.isArray(data.updates) ? data.updates : [])
    } catch (e) {
      setUpdateMsg(e instanceof Error ? e.message : "Could not load updates.")
    }
  }

  async function createBot() {
    setBotMsg("")
    try {
      const res = await fetch(base + "/v1/admin/bots", {
        method: "POST",
        headers: { "content-type": "application/json", ...authHeader },
        body: JSON.stringify({
          username: newBotUsername,
          name: newBotName,
          avatar: newBotAvatar,
          welcome: newBotWelcome,
          help: newBotHelp,
          webhookUrl: newBotWebhook,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "Could not create the bot.")
      setNewBotUsername("")
      setNewBotName("")
      setNewBotAvatar("")
      setNewBotWelcome("")
      setNewBotHelp("")
      setNewBotWebhook("")
      setBotMsg(
        typeof data.token === "string"
          ? "Bot created. Copy this bot token now (it is shown only once): " + data.token
          : "Bot created.",
      )
      void loadBots()
    } catch (e) {
      setBotMsg(e instanceof Error ? e.message : "Could not create the bot.")
    }
  }

  async function deleteBot(id: string) {
    try {
      const res = await fetch(base + "/v1/admin/bots/" + encodeURIComponent(id), {
        method: "DELETE",
        headers: authHeader,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "Could not delete the bot.")
      setBotMsg("Bot deleted.")
      void loadBots()
    } catch (e) {
      setBotMsg(e instanceof Error ? e.message : "Could not delete the bot.")
    }
  }

  async function sendUpdate() {
    if (!updateText.trim()) return
    setUpdateMsg("")
    try {
      const res = await fetch(base + "/v1/admin/bot/updates", {
        method: "POST",
        headers: { "content-type": "application/json", ...authHeader },
        body: JSON.stringify({ botUsername: updateBot, text: updateText }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "Could not send the update.")
      setUpdateText("")
      setUpdateMsg("Update sent.")
      void loadUpdates()
    } catch (e) {
      setUpdateMsg(e instanceof Error ? e.message : "Could not send the update.")
    }
  }

  async function deleteUpdate(id: string) {
    try {
      const res = await fetch(base + "/v1/admin/bot/updates/" + encodeURIComponent(id), {
        method: "DELETE",
        headers: authHeader,
      })
      if (!res.ok) throw new Error("Could not delete the update.")
      void loadUpdates()
    } catch (e) {
      setUpdateMsg(e instanceof Error ? e.message : "Could not delete the update.")
    }
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch(base + "/v1/admin/settings", { headers: authHeader })
        if (!res.ok) throw new Error("not admin")
        const data = await res.json()
        if (cancelled) return
        setTheme(data.theme ?? "")
        setLogo(data.logo ?? "")
        setBackground(data.background ?? "")
        setAiProvider(data.aiProvider ?? "openai")
        setBotUsername(data.botUsername ?? "gabz")
        setBotName(data.botName ?? "Bell Bot")
        setBotAvatar(data.botAvatar ?? "")
        setBotWelcome(data.botWelcome ?? "Welcome to Bell")
        setBotHelp(data.botHelp ?? "")
      } catch {
        if (!cancelled) setMsg("Could not load admin settings.")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    void loadInbox()
    void loadBots()
    void loadUpdates()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, state.account?.token])

  async function save(patch: Record<string, string>): Promise<boolean> {
    setSaving(true)
    setMsg("")
    try {
      const res = await fetch(base + "/v1/admin/settings", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...authHeader,
        },
        body: JSON.stringify(patch),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "Save failed")
      setMsg("Saved.")
      return true
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Save failed")
      return false
    } finally {
      setSaving(false)
    }
  }

  async function markInboxRead() {
    try {
      await fetch(base + "/v1/admin/bot/inbox/read", { method: "POST", headers: authHeader })
      void loadInbox()
    } catch {
      setInboxError("Could not mark the inbox as read.")
    }
  }

  async function deleteInboxItem(id: string) {
    try {
      await fetch(base + "/v1/admin/bot/inbox/" + encodeURIComponent(id), {
        method: "DELETE",
        headers: authHeader,
      })
      void loadInbox()
    } catch {
      setInboxError("Could not delete the message.")
    }
  }

  if (loading) {
    return <div className="p-4 text-sm text-muted-foreground">Loading admin panel…</div>
  }

  const unreadCount = inbox.filter((i) => !i.read).length

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Tabs defaultValue="bot" className="flex min-h-0 flex-1 flex-col">
        <TabsList variant="line" className="w-full flex-wrap justify-start">
          <TabsTrigger value="bot">
            <BotIcon data-icon="inline-start" />
            Bot
          </TabsTrigger>
          <TabsTrigger value="updates">
            <MegaphoneIcon data-icon="inline-start" />
            Updates
          </TabsTrigger>
          <TabsTrigger value="bots">
            <BotIcon data-icon="inline-start" />
            Bots
          </TabsTrigger>
          <TabsTrigger value="inbox">
            <InboxIcon data-icon="inline-start" />
            Inbox
            {unreadCount > 0 ? <Badge variant="secondary" className="ml-1">{unreadCount}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="branding">
            <PaletteIcon data-icon="inline-start" />
            Branding
          </TabsTrigger>
          <TabsTrigger value="gif">
            GIF
          </TabsTrigger>
          <TabsTrigger value="ai">
            <SparklesIcon data-icon="inline-start" />
            AI
          </TabsTrigger>
        </TabsList>

        <TabsContent value="bot" className="mt-4 flex-1 overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BotIcon className="size-4 text-muted-foreground" />
                Bot account
              </CardTitle>
              <CardDescription>
                Set the bot username, name, profile picture, welcome text and help text. Users can chat with the bot and ask for help.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                {botAvatar ? (
                  <img src={botAvatar} alt="Bot profile" className="size-14 rounded-full object-cover" />
                ) : (
                  <div className="flex size-14 items-center justify-center rounded-full bg-muted">
                    <BotIcon className="size-6 text-muted-foreground" />
                  </div>
                )}
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Profile picture</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      setBotAvatar(await fileToDataUrl(f))
                    }}
                  />
                  {botAvatar ? (
                    <Button variant="ghost" size="sm" className="w-fit" onClick={() => setBotAvatar("")}>
                      Remove picture
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Username</span>
                <input
                  className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={botUsername}
                  onChange={(e) => setBotUsername(e.target.value)}
                  placeholder="gabz"
                  autoCapitalize="none"
                  autoCorrect="off"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Display name</span>
                <input
                  className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={botName}
                  onChange={(e) => setBotName(e.target.value)}
                  placeholder="Bell Bot"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Welcome message</span>
                <input
                  className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={botWelcome}
                  onChange={(e) => setBotWelcome(e.target.value)}
                  placeholder="Welcome to Bell"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Help reply (sent when a user writes "help")</span>
                <textarea
                  className="min-h-24 rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={botHelp}
                  onChange={(e) => setBotHelp(e.target.value)}
                  placeholder="Tell users how to get started…"
                />
              </div>
              <Button
                size="sm"
                className="w-fit"
                onClick={async () => {
                  const ok = await save({ botUsername, botName, botAvatar, botWelcome, botHelp })
                  if (ok && onApply) {
                    const bot = {
                      username: botUsername.trim().toLowerCase(),
                      name: botName,
                      avatar: botAvatar,
                      welcome: botWelcome,
                      help: botHelp,
                    }
                    onApply({ ...state, bot })
                  }
                }}
                disabled={saving}
              >
                <UploadIcon data-icon="inline-start" />
                Save bot
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="updates" className="mt-4 flex-1 overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MegaphoneIcon className="size-4 text-muted-foreground" />
                Send bot update
              </CardTitle>
              <CardDescription>
                Send a message from a bot to all users. Users see it in their chat with that bot.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <select
                className="rounded-md border bg-background px-2 py-1.5 text-sm"
                value={updateBot}
                onChange={(e) => setUpdateBot(e.target.value)}
              >
                {bots.map((b) => (
                  <option key={b.id} value={b.username}>
                    {b.name} (@{b.username}){b.official ? " · official" : ""}
                  </option>
                ))}
              </select>
              <textarea
                className="min-h-20 rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                value={updateText}
                onChange={(e) => setUpdateText(e.target.value)}
                placeholder="Write an update…"
                aria-label="Update text"
              />
              <Button size="sm" className="w-fit" onClick={() => void sendUpdate()} disabled={!updateText.trim() || !updateBot}>
                <MegaphoneIcon data-icon="inline-start" />
                Send update
              </Button>
              {updateMsg ? <p className="text-sm text-muted-foreground">{updateMsg}</p> : null}
              {updates.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <span className="text-xs text-muted-foreground">Sent updates</span>
                  {updates.map((u) => (
                    <div key={u.id} className="flex items-start gap-2 rounded-lg border p-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{u.botUsername}</Badge>
                          <span className="ml-auto text-[10px] text-muted-foreground">
                            {new Date(u.at).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-sm break-words whitespace-pre-wrap">{u.text}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0"
                        onClick={() => void deleteUpdate(u.id)}
                        aria-label="Delete bot update"
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bots" className="mt-4 flex-1 overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BotIcon className="size-4 text-muted-foreground" />
                Custom bots
              </CardTitle>
              <CardDescription>
                Create more bots. Each bot can have a webhook URL. The Relay posts a JSON event to the webhook when a user sends a message to that bot.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {bots.map((b) => (
                <div key={b.id} className="flex items-center gap-2 rounded-lg border p-2">
                  {b.avatar ? (
                    <img src={b.avatar} alt={b.name} className="size-9 rounded-full object-cover" />
                  ) : (
                    <div className="flex size-9 items-center justify-center rounded-full bg-muted">
                      <BotIcon className="size-4 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{b.name}</div>
                    <div className="truncate text-xs text-muted-foreground">@{b.username}{b.official ? " · official" : ""}</div>
                    {!b.official && b.webhookUrl ? (
                      <div className="truncate font-mono text-[10px] text-muted-foreground">{b.webhookUrl}</div>
                    ) : null}
                  </div>
                  {b.official ? (
                    <Badge variant="secondary">Official</Badge>
                  ) : (
                    <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={() => void deleteBot(b.id)} aria-label={"Delete bot " + b.username}>
                      <Trash2Icon className="size-4" />
                    </Button>
                  )}
                </div>
              ))}

              <div className="flex flex-col gap-2 rounded-lg border p-3">
                <span className="text-xs font-medium text-muted-foreground">New bot</span>
                <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
                  {newBotAvatar ? (
                    <img src={newBotAvatar} alt="Bot profile" className="size-12 rounded-full object-cover" />
                  ) : (
                    <div className="flex size-12 items-center justify-center rounded-full bg-muted">
                      <BotIcon className="size-5 text-muted-foreground" />
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="Bot profile picture"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      setNewBotAvatar(await fileToDataUrl(f))
                    }}
                  />
                </div>
                <input
                  className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={newBotUsername}
                  onChange={(e) => setNewBotUsername(e.target.value)}
                  placeholder="Bot username (letters, numbers, _)"
                  aria-label="New bot username"
                  autoCapitalize="none"
                  autoCorrect="off"
                />
                <input
                  className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={newBotName}
                  onChange={(e) => setNewBotName(e.target.value)}
                  placeholder="Display name"
                  aria-label="New bot display name"
                />
                <input
                  className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={newBotWelcome}
                  onChange={(e) => setNewBotWelcome(e.target.value)}
                  placeholder="Welcome message (optional)"
                  aria-label="New bot welcome"
                />
                <textarea
                  className="min-h-16 rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={newBotHelp}
                  onChange={(e) => setNewBotHelp(e.target.value)}
                  placeholder="Help reply (optional)"
                  aria-label="New bot help"
                />
                <input
                  className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                  value={newBotWebhook}
                  onChange={(e) => setNewBotWebhook(e.target.value)}
                  placeholder="Webhook URL (optional, https://…)"
                  aria-label="New bot webhook URL"
                  autoCapitalize="none"
                  autoCorrect="off"
                />
                <Button size="sm" className="w-fit" onClick={() => void createBot()} disabled={!newBotUsername.trim()}>
                  <PlusIcon data-icon="inline-start" />
                  Create bot
                </Button>
              </div>
              {botMsg ? <p className="text-sm text-muted-foreground">{botMsg}</p> : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inbox" className="mt-4 flex-1 overflow-y-auto">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <InboxIcon className="size-4 text-muted-foreground" />
                  Bot inbox
                  {unreadCount > 0 ? <Badge variant="secondary">{unreadCount} new</Badge> : null}
                </CardTitle>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" onClick={() => void loadInbox()}>
                    <RefreshCwIcon data-icon="inline-start" />
                    Refresh
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void markInboxRead()} disabled={unreadCount === 0}>
                    Mark read
                  </Button>
                </div>
              </div>
              <CardDescription>Messages that users send to the bot account.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {inboxError ? <p className="text-sm text-destructive">{inboxError}</p> : null}
              {inbox.length === 0 ? (
                <p className="text-sm text-muted-foreground">The bot inbox is empty.</p>
              ) : (
                inbox.map((item) => (
                  <div key={item.id} className="flex items-start gap-2 rounded-lg border p-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{item.fromUsername}</span>
                        {item.toUsername ? <Badge variant="outline">@{item.toUsername}</Badge> : null}
                        {!item.read ? <Badge variant="default">New</Badge> : null}
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                          {new Date(item.at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 text-sm break-words whitespace-pre-wrap">{item.text}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0"
                      onClick={() => void deleteInboxItem(item.id)}
                      aria-label="Delete bot inbox message"
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="branding" className="mt-4 flex-1 overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PaletteIcon className="size-4 text-muted-foreground" />
                Branding (white label)
              </CardTitle>
              <CardDescription>Logo, background and default theme for all users.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Logo (image)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    const url = await fileToDataUrl(f)
                    setLogo(url)
                  }}
                />
                {logo ? <img src={logo} alt="logo" className="h-12 w-12 rounded-md object-contain" /> : null}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Background (image)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    const url = await fileToDataUrl(f)
                    setBackground(url)
                  }}
                />
                {background ? <img src={background} alt="bg" className="h-16 w-32 rounded-md object-cover" /> : null}
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Default theme</span>
                <select
                  className="rounded-md border bg-background px-2 py-1.5 text-sm"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="">Default</option>
                  <option value="ocean">Ocean</option>
                  <option value="sunset">Sunset</option>
                  <option value="forest">Forest</option>
                </select>
              </div>
              <Button
                size="sm"
                className="w-fit"
                onClick={() => void save({ logo, background, theme })}
                disabled={saving}
              >
                <UploadIcon data-icon="inline-start" />
                Save branding
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="gif" className="mt-4 flex-1 overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle>GIF search</CardTitle>
              <CardDescription>Set the Giphy/Tenor API key. It stays on the server.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <input
                className="rounded-md border bg-background px-2 py-1.5 text-sm"
                value={gifKey}
                onChange={(e) => setGifKey(e.target.value)}
                placeholder="Giphy/Tenor API key"
              />
              <Button
                size="sm"
                className="w-fit"
                onClick={() => void save({ gifApiKey: gifKey })}
                disabled={saving || !gifKey.trim()}
              >
                Save GIF key
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai" className="mt-4 flex-1 overflow-y-auto">
          <Card>
            <CardHeader>
              <CardTitle>AI (bring your own key)</CardTitle>
              <CardDescription>Store an API key so users can chat with AI.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <select
                className="rounded-md border bg-background px-2 py-1.5 text-sm"
                value={aiProvider}
                onChange={(e) => setAiProvider(e.target.value)}
              >
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
              </select>
              <input
                className="rounded-md border bg-background px-2 py-1.5 text-sm"
                value={aiKey}
                onChange={(e) => setAiKey(e.target.value)}
                placeholder="API key"
                type="password"
              />
              <Button
                size="sm"
                className="w-fit"
                onClick={() => void save({ aiProvider, aiApiKey: aiKey })}
                disabled={saving || !aiKey.trim()}
              >
                Save AI key
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      {msg ? <p className="mt-2 text-sm text-muted-foreground">{msg}</p> : null}
    </div>
  )
}