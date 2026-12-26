import { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowLeftIcon,
  CompassIcon,
  EyeIcon,
  EyeOffIcon,
  ImagePlusIcon,
  InboxIcon,
  LayoutGridIcon,
  LockIcon,
  MailIcon,
  SettingsIcon,
  MessageCircleIcon,
  MoonIcon,
  PhoneCallIcon,
  PhoneIcon,
  PhoneIncomingIcon,
  PhoneMissedIcon,
  RotateCcwIcon,
  SendIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"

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
  Bubble,
  BubbleContent,
} from "@/components/ui/bubble"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { BackgroundBeams } from "@/components/ui/background-beams"
import { Textarea } from "@/components/ui/textarea"
import { MomentsPanel } from "@/components/moments-panel"
import { CallsPanel, type CallFilter } from "@/components/calls-panel"
import { SpacesPanel, type SpaceFilter } from "@/components/spaces-panel"
import { ContactsPanel } from "@/components/contacts-panel"
import { SettingsPanel } from "@/components/settings-panel"
import { AdminPanel } from "@/components/admin-panel"
import { AiChat } from "@/components/ai-chat"
import { SetupScreen } from "@/components/setup-screen"
import {
  acceptInvite,
  addContact,
  addReaction,
  clearState,
  completeSetup,
  contactName,
  createMyMoment,
  declineInvite,
  emptyState,
  fetchBotUpdates,
  fetchBots,
  fetchGifConfig,
  fetchInvites,
  fetchPublicSettings,
  findBot,
  loadState,
  logIn,
  recoverAccount,
  markCallsSeen,
  markRead,
  receiveMessages,
  saveState,
  searchGifs,
  searchUsers,
  sendChat,
  sendInvite,
  sendSpaceInvite,
  setNickname,
  syncBackup,
  signUp,
  toggleHidden,
  totalUnread,
  unreadCount,
  type BellState,
  type Invite,
  type PublicSettings,
  type Space,
} from "@/lib/bell"
import type { MomentAudience } from "@talkalot/core"

function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

function useDarkMode() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"))
  function toggle() {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle("dark", next)
  }
  return { dark, toggle }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

function useInstallPrompt() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches
    const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
    return standalone || iosStandalone
  })

  useEffect(() => {
    function onPrompt(event: Event) {
      event.preventDefault()
      setPrompt(event as BeforeInstallPromptEvent)
    }
    function onInstalled() {
      setInstalled(true)
      setPrompt(null)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  async function install() {
    if (!prompt) return
    await prompt.prompt()
    await prompt.userChoice
    setPrompt(null)
  }

  return { canInstall: Boolean(prompt), installed, install }
}

function NavButton({
  icon,
  label,
  active,
  badge,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  active: boolean
  badge?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={
        "relative flex size-11 items-center justify-center rounded-xl transition-colors sm:size-12 " +
        (active
          ? "bg-primary text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:bg-muted hover:text-foreground")
      }
    >
      <span className="[&>svg]:size-6 sm:[&>svg]:size-7">{icon}</span>
      {badge && badge > 0 ? (
        <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </button>
  )
}

function FilterButton({
  icon,
  label,
  active,
  badge,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  active: boolean
  badge?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={
        "relative flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium transition-colors sm:px-3 " +
        (active
          ? "bg-primary text-primary-foreground shadow-sm"
          : "border bg-card/60 text-muted-foreground hover:bg-muted hover:text-foreground")
      }
    >
      <span className="[&>svg]:size-5 sm:[&>svg]:size-6">{icon}</span>
      <span className="hidden sm:inline">{label}</span>
      {badge && badge > 0 ? (
        <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </button>
  )
}

function AuthScreen({
  mode,
  username,
  password,
  error,
  busy,
  serverMode,
  serverUrl,
  onMode,
  onUsername,
  onPassword,
  onServerMode,
  onServerUrl,
  onSubmit,
}: {
  mode: "login" | "signup"
  username: string
  password: string
  error: string
  busy: boolean
  serverMode: "main" | "custom"
  serverUrl: string
  onMode: (mode: "login" | "signup") => void
  onUsername: (value: string) => void
  onPassword: (value: string) => void
  onServerMode: (mode: "main" | "custom") => void
  onServerUrl: (value: string) => void
  onSubmit: () => void
}) {
  return (
    <div className="relative flex min-h-0 flex-1 items-start justify-center overflow-x-hidden overflow-y-auto rounded-2xl border bg-card/40 py-4 sm:items-center">
      <BackgroundBeams className="opacity-60" />
      <Card className="relative z-10 mx-3 w-full max-w-md shrink-0 bg-card/90 backdrop-blur sm:mx-4">
        <CardHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheckIcon className="size-6" />
          </div>
          <CardTitle className="text-xl">{mode === "signup" ? "Create your Bell account" : "Sign in to Bell"}</CardTitle>
          <CardDescription>
            {mode === "signup"
              ? "Pick a username and a password. No phone number. Your keys are made on this device."
              : "Enter your username and password."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Username</span>
            <input
              className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
              value={username}
              onChange={(e) => onUsername(e.target.value)}
              placeholder="alice"
              aria-label="Username"
              autoCapitalize="none"
              autoCorrect="off"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Password</span>
            <input
              type="password"
              className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
              value={password}
              onChange={(e) => onPassword(e.target.value)}
              placeholder="••••"
              aria-label="Password"
              onKeyDown={(e) => {
                if (e.key === "Enter") onSubmit()
              }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Server</span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <label className="flex items-center gap-1 text-sm">
                <input
                  type="radio"
                  name="serverMode"
                  checked={serverMode === "main"}
                  onChange={() => onServerMode("main")}
                />
                Cloud.bell (cloud)
              </label>
              <label className="flex items-center gap-1 text-sm">
                <input
                  type="radio"
                  name="serverMode"
                  checked={serverMode === "custom"}
                  onChange={() => onServerMode("custom")}
                />
                Your server
              </label>
            </div>
            {serverMode === "custom" ? (
              <input
                className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                value={serverUrl}
                onChange={(e) => onServerUrl(e.target.value)}
                placeholder="https://your.relay.example"
                aria-label="Server URL"
                autoCapitalize="none"
                autoCorrect="off"
              />
            ) : null}
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <Button size="lg" onClick={onSubmit} disabled={busy}>
            <ShieldCheckIcon data-icon="inline-start" />
            {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => onMode(mode === "signup" ? "login" : "signup")}
          >
            {mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

export function App() {
  const [state, setState] = useState<BellState>(() => loadState())
  const stateRef = useRef(state)
  stateRef.current = state
  const { dark, toggle } = useDarkMode()
  const installPrompt = useInstallPrompt()

  const [mode, setMode] = useState<"login" | "signup">("login")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [authError, setAuthError] = useState("")
  const [busy, setBusy] = useState(false)
  const [serverMode, setServerMode] = useState<"main" | "custom">("main")
  const [serverUrlInput, setServerUrlInput] = useState("")
  const [recoverMode, setRecoverMode] = useState(false)
  const [recoveryKeyInput, setRecoveryKeyInput] = useState("")
  const [newPasswordInput, setNewPasswordInput] = useState("")
  const [recoveryKeyShown, setRecoveryKeyShown] = useState<string | null>(null)

  const [selectedContact, setSelectedContact] = useState<string | null>(null)
  const [chatError, setChatError] = useState("")

  const [draft, setDraft] = useState("")
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const [gifOpen, setGifOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [tab, setTab] = useState("chats")
  const [chatFilter, setChatFilter] = useState<"inbox" | "hidden" | "unread" | "invites">("inbox")
  const [callFilter, setCallFilter] = useState<CallFilter>("new")
  const [spaceFilter, setSpaceFilter] = useState<SpaceFilter>("mine")
  const [gifQuery, setGifQuery] = useState("")
  const [gifResults, setGifResults] = useState<string[]>([])
  const [gifError, setGifError] = useState("")
  const [gifEnabled, setGifEnabled] = useState<boolean | null>(null)
  const [publicSettings, setPublicSettings] = useState<PublicSettings>({
    logo: "",
    background: "",
    theme: "",
    gifEnabled: false,
    aiEnabled: false,
    aiProvider: "",
    botUsername: "",
    botName: "",
    botAvatar: "",
    botWelcome: "",
    botHelp: "",
  })

  function apply(next: BellState) {
    saveState(next)
    stateRef.current = next
    setState(next)
    void syncBackup(next)
  }

  function handleReset() {
    const session = stateRef.current
    clearState(session)
    const fresh = emptyState(session.serverUrl)
    stateRef.current = fresh
    setState(fresh)
    setSelectedContact(null)
    setAuthError("")
    setChatError("")
    setGifOpen(false)
    setGifEnabled(null)
    setTab("chats")
  }

  const ready = Boolean(state.account)
  const accountUserId = state.account?.userId

  // Pull new messages while signed in.
  useEffect(() => {
    if (!ready || !accountUserId) return
    let cancelled = false
    let pulling = false

    async function pull() {
      if (cancelled || pulling) return
      pulling = true
      try {
        const r = await receiveMessages(stateRef.current)
        if (!cancelled && r.changed) {
          stateRef.current = r.state
          setState(r.state)
        }
      } finally {
        pulling = false
      }
    }

    void pull()
    const timer = window.setInterval(() => void pull(), 1500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [ready, accountUserId, state.serverUrl])

  // Pull pending invites while signed in.
  useEffect(() => {
    if (!ready || !accountUserId) return
    let cancelled = false
    let pulling = false

    async function pull() {
      if (cancelled || pulling) return
      pulling = true
      try {
        const r = await fetchInvites(stateRef.current)
        if (!cancelled && r.changed) {
          stateRef.current = r.state
          setState(r.state)
        }
      } finally {
        pulling = false
      }
    }

    void pull()
    const timer = window.setInterval(() => void pull(), 4000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [ready, accountUserId, state.serverUrl])

  // Mark the open chat as read when it is visible.
  useEffect(() => {
    if (tab !== "chats" || !selectedContact) return
    if (unreadCount(stateRef.current, selectedContact) > 0) {
      apply(markRead(stateRef.current, selectedContact))
    }
  }, [state, selectedContact, tab])

  // Load the GIF setting from the server when signed in.
  useEffect(() => {
    if (!ready) return
    let cancelled = false
    fetchGifConfig(state.serverUrl).then((cfg) => {
      if (!cancelled) setGifEnabled(cfg.gifEnabled)
    })
    return () => {
      cancelled = true
    }
  }, [ready, state.serverUrl])

  // Pull bot updates while signed in.
  useEffect(() => {
    if (!ready || !accountUserId) return
    let cancelled = false
    let pulling = false

    async function pull() {
      if (cancelled || pulling) return
      pulling = true
      try {
        const r = await fetchBotUpdates(stateRef.current)
        if (!cancelled && r.changed) {
          stateRef.current = r.state
          setState(r.state)
        }
      } finally {
        pulling = false
      }
    }

    void pull()
    const timer = window.setInterval(() => void pull(), 4000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [ready, accountUserId, state.serverUrl])

  // Load public branding/theme and bot settings.
  useEffect(() => {
    let cancelled = false
    Promise.all([fetchPublicSettings(state.serverUrl), fetchBots(state.serverUrl)]).then(([s, bots]) => {
      if (cancelled) return
      setPublicSettings(s)
      if (s.theme) document.documentElement.setAttribute("data-theme", s.theme)
      if (s.background) document.body.style.backgroundImage = "url(" + s.background + ")"
      const cur = stateRef.current
      if (!cur.account) return
      const nextBot = {
        username: (s.botUsername || "gabz").trim().toLowerCase(),
        name: s.botName || "Bell Bot",
        avatar: s.botAvatar || "",
        welcome: s.botWelcome || "Welcome to Bell",
        help: s.botHelp || cur.bot?.help || "",
      }
      if (JSON.stringify(cur.bot) !== JSON.stringify(nextBot) || JSON.stringify(cur.bots ?? []) !== JSON.stringify(bots)) {
        apply({ ...cur, bot: nextBot, bots })
      }
    })
    return () => {
      cancelled = true
    }
  }, [state.serverUrl])

  async function handleSignUp() {
    if (busy) return
    setBusy(true)
    setAuthError("")
    const chosenServer = serverMode === "main" ? "" : serverUrlInput
    const r = await signUp(username, password, chosenServer)
    setBusy(false)
    if (r.error) {
      setAuthError(r.error)
      return
    }
    if (r.recoveryKey) setRecoveryKeyShown(r.recoveryKey)
    apply(r.state)
    setUsername("")
    setPassword("")
  }

  async function handleLogin() {
    if (busy) return
    setBusy(true)
    setAuthError("")
    const chosenServer = serverMode === "main" ? "" : serverUrlInput
    const r = await logIn(username, password, chosenServer)
    setBusy(false)
    if (r.error) {
      setAuthError(r.error)
      return
    }
    apply(r.state)
    setUsername("")
    setPassword("")
  }

  async function handleRecover() {
    if (busy) return
    setBusy(true)
    setAuthError("")
    const chosenServer = serverMode === "main" ? "" : serverUrlInput
    const r = await recoverAccount(username, recoveryKeyInput, newPasswordInput, chosenServer)
    setBusy(false)
    if (r.error) {
      setAuthError(r.error)
      return
    }
    apply(r.state)
    setUsername("")
    setPassword("")
    setRecoveryKeyInput("")
    setNewPasswordInput("")
    setRecoverMode(false)
  }

  async function setupAddContact(rawName: string): Promise<string | null> {
    const name = rawName.trim().toLowerCase().split("@")[0]
    if (!name) return "Enter a username."
    try {
      const users = await searchUsers(stateRef.current.serverUrl, name)
      const user = users.find((u) => u.username === name)
      if (!user) return "No such user."
      if (user.username === stateRef.current.account?.username) return "That is you."
      const r = await addContact(stateRef.current, user)
      if (r.error) return r.error
      apply(r.state)
      return null
    } catch {
      return "Could not search users."
    }
  }

  async function handleCompleteSetup() {
    const next = await completeSetup(stateRef.current)
    stateRef.current = next
    setState(next)
    const botName = next.bot?.username || "gabz"
    const botContact = next.contacts.find((c) => c.username === botName) ?? next.contacts[0]
    setSelectedContact(botContact ? botContact.username : null)
  }

  function openChat(contactUsername: string) {
    setTab("chats")
    setSelectedContact(contactUsername)
    apply(markRead(stateRef.current, contactUsername))
  }

  function handleTab(next: string) {
    if (tab === "calls" && next !== "calls") apply(markCallsSeen(stateRef.current))
    setTab(next)
  }

  async function handleSendInvite(name: string, nickname: string): Promise<string | null> {
    const r = await sendInvite(stateRef.current, name, nickname)
    if (r.error) return r.error
    apply(r.state)
    return null
  }

  function handleSetNickname(name: string, nickname: string) {
    apply(setNickname(stateRef.current, name, nickname))
  }

  async function handleAcceptInvite(invite: Invite) {
    const r = await acceptInvite(stateRef.current, invite)
    if (r.error) {
      setChatError(r.error)
      return
    }
    stateRef.current = r.state
    setState(r.state)
    if (invite.kind === "contact") {
      openChat(invite.fromUsername)
    } else {
      setTab("spaces")
      setSpaceFilter("joined")
    }
  }

  async function handleDeclineInvite(invite: Invite) {
    const r = await declineInvite(stateRef.current, invite)
    if (r.error) return
    stateRef.current = r.state
    setState(r.state)
  }

  async function handleSpaceInvite(space: Space, name: string): Promise<string | null> {
    const r = await sendSpaceInvite(stateRef.current, space, name)
    if (r.error) return r.error
    return null
  }

  async function handleSend() {
    const text = draft.trim()
    if (!text || !selectedContact) return
    setDraft("")
    const r = await sendChat(stateRef.current, selectedContact, { kind: "text", text })
    if (r.error) {
      setChatError(r.error)
      setDraft(text)
      return
    }
    setChatError("")
    apply(r.state)
    inputRef.current?.focus()
  }

  async function handleSendGif(url: string) {
    if (!selectedContact) return
    const r = await sendChat(stateRef.current, selectedContact, { kind: "gif", gifUrl: url })
    if (r.error) {
      setChatError(r.error)
      return
    }
    setChatError("")
    apply(r.state)
    setGifOpen(false)
  }

  async function openGifPicker() {
    setGifOpen(true)
    setGifQuery("")
    setGifResults([])
    setGifError("")
    if (gifEnabled === null) {
      const cfg = await fetchGifConfig(state.serverUrl)
      setGifEnabled(cfg.gifEnabled)
      if (!cfg.gifEnabled) setGifError("GIF search is not set up on this server yet.")
    } else if (!gifEnabled) {
      setGifError("GIF search is not set up on this server yet.")
    }
  }

  useEffect(() => {
    if (!gifOpen || !gifEnabled) return
    let cancelled = false
    const t = window.setTimeout(() => {
      searchGifs(state.serverUrl, gifQuery).then((r) => {
        if (cancelled) return
        setGifResults(r.urls)
        setGifError(r.error ?? "")
      })
    }, 300)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [gifOpen, gifQuery, gifEnabled, state.serverUrl])

  async function handleCreateMoment(text: string, audience: MomentAudience) {
    const r = await createMyMoment(stateRef.current, text, audience)
    if (r.error) throw new Error(r.error)
    apply(r.state)
  }

  const messagesForContact = useMemo(
    () => state.messages.filter((m) => m.contact === selectedContact),
    [state.messages, selectedContact],
  )

  const selectedContactObj = state.contacts.find((c) => c.username === selectedContact)

  if (!ready) {
    return (
      <div className="flex h-svh flex-col overflow-hidden bg-background">
        <header className="app-header flex shrink-0 items-center gap-2 border-b sm:gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <MessageCircleIcon className="size-6" />
          </div>
          <span className="text-base font-semibold tracking-tight">Bell</span>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="icon" className="size-10 [&>svg]:size-5" onClick={toggle} aria-label={dark ? "Use light mode" : "Use dark mode"}>
              {dark ? <SunIcon /> : <MoonIcon />}
            </Button>
          </div>
        </header>
        <main className="app-main mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col pt-2 sm:pt-4 md:pt-6">
          {recoverMode ? (
            <div className="relative z-10 mx-3 w-full max-w-md shrink-0 rounded-xl border bg-card/90 p-4 backdrop-blur sm:mx-4">
              <h2 className="mb-2 text-lg font-semibold">Recover account</h2>
              <p className="mb-3 text-sm text-muted-foreground">Use your recovery key to set a new password.</p>
              <div className="flex flex-col gap-2">
                <input className="rounded-md border bg-background px-2.5 py-2 text-sm" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" autoCapitalize="none" autoCorrect="off" />
                <input className="rounded-md border bg-background px-2.5 py-2 text-sm" value={recoveryKeyInput} onChange={(e) => setRecoveryKeyInput(e.target.value)} placeholder="Recovery key" autoCapitalize="none" autoCorrect="off" />
                <input type="password" className="rounded-md border bg-background px-2.5 py-2 text-sm" value={newPasswordInput} onChange={(e) => setNewPasswordInput(e.target.value)} placeholder="New password" />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <label className="flex items-center gap-1 text-sm">
                    <input type="radio" name="serverMode" checked={serverMode === "main"} onChange={() => setServerMode("main")} />
                    Cloud.bell (cloud)
                  </label>
                  <label className="flex items-center gap-1 text-sm">
                    <input type="radio" name="serverMode" checked={serverMode === "custom"} onChange={() => setServerMode("custom")} />
                    Your server
                  </label>
                </div>
                {serverMode === "custom" ? (
                  <input className="rounded-md border bg-background px-2.5 py-2 text-sm" value={serverUrlInput} onChange={(e) => setServerUrlInput(e.target.value)} placeholder="https://your.relay.example" autoCapitalize="none" autoCorrect="off" />
                ) : null}
                {authError ? <p className="text-sm text-destructive">{authError}</p> : null}
                <Button size="lg" onClick={() => void handleRecover()} disabled={busy}>
                  {busy ? "Please wait…" : "Recover"}
                </Button>
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => { setRecoverMode(false); setAuthError("") }}>
                  Back to sign in
                </Button>
              </div>
            </div>
          ) : (
            <AuthScreen
              mode={mode}
              username={username}
              password={password}
              error={authError}
              busy={busy}
              serverMode={serverMode}
              serverUrl={serverUrlInput}
              onMode={(next) => {
                setMode(next)
                setAuthError("")
              }}
              onUsername={setUsername}
              onPassword={setPassword}
              onServerMode={setServerMode}
              onServerUrl={setServerUrlInput}
              onSubmit={mode === "signup" ? () => void handleSignUp() : () => void handleLogin()}
            />
          )}
          {!recoverMode && mode === "login" ? (
            <div className="mx-3 mt-2 w-full max-w-md sm:mx-4">
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => { setRecoverMode(true); setAuthError("") }}>
                Forgot password? Recover with recovery key
              </Button>
            </div>
          ) : null}
        </main>
      </div>
    )
  }

  if (ready && state.setupDone === false) {
    return (
      <div className="flex h-svh flex-col overflow-hidden bg-background">
        <header className="app-header flex shrink-0 items-center gap-2 border-b sm:gap-3">
          {publicSettings.logo ? (
            <img src={publicSettings.logo} alt="Bell" className="size-8 shrink-0 rounded-lg object-contain" />
          ) : (
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <MessageCircleIcon className="size-4" />
            </div>
          )}
          <span className="shrink-0 text-base font-semibold tracking-tight">Bell</span>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="icon" className="size-10 [&>svg]:size-5" onClick={toggle} aria-label={dark ? "Use light mode" : "Use dark mode"}>
              {dark ? <SunIcon /> : <MoonIcon />}
            </Button>
            <Button variant="ghost" size="icon" className="size-10 [&>svg]:size-5" onClick={handleReset} aria-label="Sign out">
              <RotateCcwIcon />
            </Button>
          </div>
        </header>
        <main className="app-main mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col overflow-y-auto pt-2 sm:pt-4 md:pt-6">
          <SetupScreen
            state={state}
            onAddContact={setupAddContact}
            onComplete={handleCompleteSetup}
            canInstall={installPrompt.canInstall}
            installed={installPrompt.installed}
            onInstall={installPrompt.install}
          />
        </main>
      </div>
    )
  }

  const isAdmin = state.account?.username === "gabz" || Boolean(state.account?.admin)
  const unreadTotal = totalUnread(state)
  const callHistory = state.callHistory
  const newCallCount = callHistory.filter((c) => c.at > state.callsSeenAt).length
  const missedCallCount = callHistory.filter((c) => c.missed && c.at > state.callsSeenAt).length
  const contactInviteCount = state.invites.filter((i) => i.kind === "contact").length
  const spaceInviteCount = state.invites.filter((i) => i.kind === "space").length
  const hiddenCount = state.hiddenContacts.length

  const chats = chatFilter === "hidden"
    ? state.contacts.filter((c) => state.hiddenContacts.includes(c.username))
    : chatFilter === "unread"
      ? state.contacts.filter((c) => unreadCount(state, c.username) > 0)
      : state.contacts.filter((c) => !state.hiddenContacts.includes(c.username))

  const selectedDisplayName = selectedContactObj ? contactName(state, selectedContactObj) : ""
  const selectedBot = selectedContactObj ? findBot(state, selectedContactObj.username) : undefined
  const selectedIsBot = Boolean(selectedBot)

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
      <header className="app-header flex shrink-0 items-center gap-2 border-b sm:gap-3">
        <span className="shrink-0 text-2xl font-bold tracking-tight" style={{ fontFamily: "'Geist', system-ui, sans-serif" }}>Bell</span>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="icon" className="size-10 [&>svg]:size-5" onClick={() => handleTab("settings")} aria-label="Settings" title="Settings">
            <SettingsIcon />
          </Button>
          <Button variant="ghost" size="icon" className="size-10 [&>svg]:size-5" onClick={() => setAboutOpen(true)} aria-label="About" title="About">
            <SparklesIcon />
          </Button>
          <Button variant="ghost" size="icon" className="size-10 [&>svg]:size-5" onClick={toggle} aria-label={dark ? "Use light mode" : "Use dark mode"} title={dark ? "Use light mode" : "Use dark mode"}>
            {dark ? <SunIcon /> : <MoonIcon />}
          </Button>
          <Button variant="ghost" size="icon" className="size-10 [&>svg]:size-5" onClick={handleReset} aria-label="Sign out" title="Sign out">
            <RotateCcwIcon />
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Main"
          className="flex shrink-0 flex-col items-center gap-1.5 border-r px-1.5 py-3 sm:gap-2 sm:px-2"
          style={{ paddingLeft: "max(0.375rem, env(safe-area-inset-left))" }}
        >
          <NavButton icon={<MessageCircleIcon />} label="Chats" active={tab === "chats"} badge={unreadTotal} onClick={() => handleTab("chats")} />
          <NavButton icon={<PhoneIcon />} label="Calls" active={tab === "calls"} badge={missedCallCount || 0} onClick={() => handleTab("calls")} />
          <NavButton icon={<SparklesIcon />} label="Moments" active={tab === "moments"} onClick={() => handleTab("moments")} />
          {(publicSettings.aiEnabled || Boolean(state.aiKey)) ? (
            <NavButton icon={<SparklesIcon />} label="AI" active={tab === "ai"} onClick={() => handleTab("ai")} />
          ) : null}
          <NavButton icon={<LayoutGridIcon />} label="Spaces" active={tab === "spaces"} badge={spaceInviteCount} onClick={() => handleTab("spaces")} />
          <NavButton icon={<UsersIcon />} label="Contacts" active={tab === "contacts"} badge={contactInviteCount} onClick={() => handleTab("contacts")} />
          <NavButton icon={<SettingsIcon />} label="Settings" active={tab === "settings"} onClick={() => handleTab("settings")} />
          {isAdmin ? (
            <NavButton icon={<ShieldCheckIcon />} label="Admin" active={tab === "admin"} onClick={() => handleTab("admin")} />
          ) : null}
        </nav>

        <main className="app-main mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col pt-2 sm:pt-3">
          {tab === "chats" ? (
            <div className="flex flex-wrap items-center gap-1.5 pb-2 sm:gap-2">
              <FilterButton icon={<InboxIcon />} label="Inbox" active={chatFilter === "inbox"} badge={contactInviteCount} onClick={() => setChatFilter("inbox")} />
              <FilterButton icon={<EyeOffIcon />} label="Hidden" active={chatFilter === "hidden"} badge={hiddenCount} onClick={() => setChatFilter("hidden")} />
              <FilterButton icon={<MessageCircleIcon />} label="Unread" active={chatFilter === "unread"} badge={unreadTotal} onClick={() => setChatFilter("unread")} />
              <FilterButton icon={<MailIcon />} label="Invites" active={chatFilter === "invites"} badge={contactInviteCount} onClick={() => setChatFilter("invites")} />
            </div>
          ) : null}

          {tab === "calls" ? (
            <div className="flex flex-wrap items-center gap-1.5 pb-2 sm:gap-2">
              <FilterButton icon={<PhoneMissedIcon />} label="Missed" active={callFilter === "missed"} badge={missedCallCount} onClick={() => setCallFilter("missed")} />
              <FilterButton icon={<PhoneCallIcon />} label="Ongoing" active={callFilter === "ongoing"} onClick={() => setCallFilter("ongoing")} />
              <FilterButton icon={<PhoneIncomingIcon />} label="New" active={callFilter === "new"} badge={newCallCount} onClick={() => setCallFilter("new")} />
            </div>
          ) : null}

          {tab === "spaces" ? (
            <div className="flex flex-wrap items-center gap-1.5 pb-2 sm:gap-2">
              <FilterButton icon={<InboxIcon />} label="Invites" active={spaceFilter === "invites"} badge={spaceInviteCount} onClick={() => setSpaceFilter("invites")} />
              <FilterButton icon={<LayoutGridIcon />} label="My Spaces" active={spaceFilter === "mine"} onClick={() => setSpaceFilter("mine")} />
              <FilterButton icon={<CompassIcon />} label="Explore" active={spaceFilter === "explore"} onClick={() => setSpaceFilter("explore")} />
              <FilterButton icon={<UsersIcon />} label="Joined Spaces" active={spaceFilter === "joined"} onClick={() => setSpaceFilter("joined")} />
            </div>
          ) : null}

          {tab === "chats" ? (
            <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
              {/* Chat sidebar */}
              <aside
                className={
                  "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto md:w-72 md:flex-none md:shrink-0 " +
                  (selectedContact && selectedContactObj ? "hidden md:flex" : "flex")
                }
              >
                {chatFilter === "inbox" ? (
                  <ContactsPanel
                    state={state}
                    mode="contacts"
                    onOpenChat={openChat}
                    onSendInvite={handleSendInvite}
                    onSetNickname={handleSetNickname}
                    onAcceptInvite={handleAcceptInvite}
                    onDeclineInvite={handleDeclineInvite}
                  />
                ) : null}

                {chatFilter === "invites" ? (
                  <ContactsPanel
                    state={state}
                    mode="invites"
                    onOpenChat={openChat}
                    onSendInvite={handleSendInvite}
                    onSetNickname={handleSetNickname}
                    onAcceptInvite={handleAcceptInvite}
                    onDeclineInvite={handleDeclineInvite}
                  />
                ) : null}

                {chatFilter !== "invites" ? (
                <Card size="sm" className="shrink-0">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      {chatFilter === "hidden" ? <EyeOffIcon className="size-4 text-muted-foreground" /> : chatFilter === "unread" ? <MessageCircleIcon className="size-4 text-muted-foreground" /> : <InboxIcon className="size-4 text-muted-foreground" />}
                      {chatFilter === "hidden" ? "Hidden chats" : chatFilter === "unread" ? "Unread chats" : "Inbox"}
                    </CardTitle>
                    <CardDescription>
                      {chatFilter === "hidden"
                        ? "Chats you hid from the inbox."
                        : chatFilter === "unread"
                          ? "Chats with new messages."
                          : "Tap a chat to open it."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-2">
                    {chats.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {chatFilter === "hidden"
                          ? "No hidden chats."
                          : chatFilter === "unread"
                            ? "No unread chats."
                            : "No chats yet. Send an invite in Contacts."}
                      </p>
                    ) : (
                      chats.map((c) => {
                        const display = contactName(state, c)
                        const botInfo = findBot(state, c.username)
                        const isBot = Boolean(botInfo)
                        const isHidden = state.hiddenContacts.includes(c.username)
                        const unread = unreadCount(state, c.username)
                        return (
                          <div
                            key={c.username}
                            className={
                              "flex items-center gap-2 rounded-lg p-1 " +
                              (selectedContact === c.username ? "bg-muted" : "hover:bg-muted/60")
                            }
                          >
                            <button
                              onClick={() => openChat(c.username)}
                              className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-1 text-left"
                            >
                              <Avatar className="size-9">
                                {isBot && botInfo?.avatar ? <AvatarImage src={botInfo.avatar} alt={display} /> : null}
                                <AvatarFallback>{display.slice(0, 1).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-medium">{display}</div>
                                <div className="truncate text-xs text-muted-foreground">
                                  {display === c.username ? "Encrypted chat" : c.username}
                                </div>
                              </div>
                              {unread > 0 ? (
                                <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                                  {unread > 99 ? "99+" : unread}
                                </span>
                              ) : null}
                            </button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 shrink-0"
                              onClick={() => apply(toggleHidden(stateRef.current, c.username))}
                              aria-label={isHidden ? "Show chat in inbox" : "Hide chat"}
                              title={isHidden ? "Show in inbox" : "Hide chat"}
                            >
                              {isHidden ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
                            </Button>
                          </div>
                        )
                      })
                    )}
                  </CardContent>
                </Card>
                ) : null}
              </aside>

              {/* Chat */}
              <section
                className={
                  "flex min-h-0 flex-1 flex-col " +
                  (selectedContact && selectedContactObj ? "flex" : "hidden md:flex")
                }
              >
                {!selectedContact || !selectedContactObj ? (
                  <Card className="flex flex-1 items-center justify-center">
                    <CardContent className="text-center text-sm text-muted-foreground">
                      Pick a chat to start.
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="flex min-h-0 flex-1 flex-col overflow-hidden py-0">
                    <div className="flex items-center gap-2 border-b p-2.5 sm:gap-3 sm:p-3">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="-ml-1 shrink-0 md:hidden"
                        onClick={() => setSelectedContact(null)}
                        aria-label="Back to chats"
                      >
                        <ArrowLeftIcon />
                      </Button>
                      <Avatar className="size-9 shrink-0">
                        {selectedIsBot && selectedBot?.avatar ? <AvatarImage src={selectedBot.avatar} alt={selectedDisplayName} /> : null}
                        <AvatarFallback>{selectedDisplayName.slice(0, 1).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{selectedDisplayName}</div>
                        <div className="text-xs text-muted-foreground">
                          {selectedIsBot ? "Bot · help" : "Encrypted"}
                        </div>
                      </div>
                      <Badge variant="secondary" className="hidden sm:inline-flex">
                        {selectedIsBot ? "Help" : <><LockIcon className="size-3" />Encrypted</>}
                      </Badge>
                    </div>

                    {messagesForContact.length === 0 ? (
                      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
                        <div className="flex size-11 items-center justify-center rounded-full bg-muted">
                          <LockIcon className="size-5 text-muted-foreground" />
                        </div>
                        <p className="text-sm font-medium">No messages yet</p>
                        <p className="max-w-xs text-sm text-muted-foreground">
                          Send a message to start the chat.
                        </p>
                      </div>
                    ) : (
                      <MessageScrollerProvider autoScroll>
                        <MessageScroller className="flex-1">
                          <MessageScrollerViewport>
                            <MessageScrollerContent className="px-4 py-4">
                              {messagesForContact.map((message) => (
                                <MessageScrollerItem key={message.id} messageId={message.id} scrollAnchor={message.from === "me"}>
                                  <Message align={message.from === "me" ? "end" : "start"}>
                                    <MessageAvatar>
                                      <Avatar className="size-8">
                                        {message.from === "them" && selectedIsBot && selectedBot?.avatar ? (
                                          <AvatarImage src={selectedBot.avatar} alt={selectedDisplayName} />
                                        ) : null}
                                        <AvatarFallback>
                                          {message.from === "me" ? state.account?.username?.slice(0, 1).toUpperCase() : selectedDisplayName.slice(0, 1).toUpperCase()}
                                        </AvatarFallback>
                                      </Avatar>
                                    </MessageAvatar>
                                    <MessageContent>
                                      <MessageHeader>{message.from === "me" ? "You" : selectedDisplayName}</MessageHeader>
                                      <Bubble align={message.from === "me" ? "end" : "start"} variant={message.from === "me" ? "default" : "muted"}>
                                        <BubbleContent>
                                          {message.kind === "gif" && message.gifUrl ? (
                                            <img src={message.gifUrl} alt="GIF" className="max-h-48 rounded-md" />
                                          ) : (
                                            message.text
                                          )}
                                        </BubbleContent>
                                      </Bubble>
                                      <MessageFooter className="gap-1">
                                        {formatTime(message.at)}
                                        <LockIcon className="size-3" aria-label="Encrypted" />
                                        <button
                                          className="text-xs text-muted-foreground hover:text-foreground"
                                          onClick={() => apply(addReaction(state, message.id, "❤️"))}
                                          aria-label="React"
                                        >
                                          ❤️
                                        </button>
                                        <button
                                          className="text-xs text-muted-foreground hover:text-foreground"
                                          onClick={() => setDraft((d) => "> " + (message.text ?? "") + "\n" + d)}
                                          aria-label="Reply"
                                        >
                                          Reply
                                        </button>
                                        {message.reactions
                                          ? Object.entries(message.reactions).map(([e, n]) => (
                                              <span key={e} className="text-xs">
                                                {e} {n}
                                              </span>
                                            ))
                                          : null}
                                      </MessageFooter>
                                    </MessageContent>
                                  </Message>
                                </MessageScrollerItem>
                              ))}
                            </MessageScrollerContent>
                          </MessageScrollerViewport>
                          <MessageScrollerButton />
                        </MessageScroller>
                      </MessageScrollerProvider>
                    )}

                    <div className="flex flex-col gap-2 border-t p-3">
                      {chatError ? <p className="text-sm text-destructive">{chatError}</p> : null}
                      <div className="flex items-end gap-2">
                        <Button variant="outline" size="icon" onClick={() => void openGifPicker()} aria-label="Send GIF">
                          <ImagePlusIcon />
                        </Button>
                        <Textarea
                          ref={inputRef}
                          value={draft}
                          onChange={(event) => setDraft(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" && !event.shiftKey) {
                              event.preventDefault()
                              void handleSend()
                            }
                          }}
                          placeholder={`Message ${selectedDisplayName}…`}
                          rows={1}
                          aria-label="Message text"
                          className="min-h-9 flex-1 resize-none"
                        />
                        <Button
                          onClick={() => void handleSend()}
                          disabled={!draft.trim()}
                          aria-label="Send encrypted message"
                          className="shrink-0 px-2.5 sm:px-3"
                        >
                          <SendIcon data-icon="inline-start" />
                          <span className="hidden sm:inline">Send</span>
                        </Button>
                      </div>
                    </div>
                  </Card>
                )}
              </section>
            </div>
          ) : null}

          {tab === "calls" ? (
            <CallsPanel state={state} onApply={apply} filter={callFilter} />
          ) : null}

          {tab === "moments" ? (
            <MomentsPanel state={state} onCreate={handleCreateMoment} />
          ) : null}

          {tab === "ai" && (publicSettings.aiEnabled || Boolean(state.aiKey)) ? (
            <AiChat state={state} />
          ) : null}

          {tab === "spaces" ? (
            <SpacesPanel
              state={state}
              onApply={apply}
              filter={spaceFilter}
              onSendInvite={handleSpaceInvite}
              onAcceptInvite={handleAcceptInvite}
              onDeclineInvite={handleDeclineInvite}
            />
          ) : null}

          {tab === "contacts" ? (
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
              <ContactsPanel
                state={state}
                mode="contacts"
                onOpenChat={openChat}
                onSendInvite={handleSendInvite}
                onSetNickname={handleSetNickname}
                onAcceptInvite={handleAcceptInvite}
                onDeclineInvite={handleDeclineInvite}
              />
            </div>
          ) : null}

          {tab === "settings" ? (
            <SettingsPanel state={state} onApply={apply} onReset={handleReset} dark={dark} toggleDark={toggle} />
          ) : null}

          {tab === "admin" && isAdmin ? (
            <AdminPanel state={state} onApply={apply} />
          ) : null}
        </main>
      </div>

      {recoveryKeyShown ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Save your recovery key</CardTitle>
              <CardDescription>Store this key somewhere safe. You need it to recover your account if you forget your password.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <code className="break-all rounded-md border bg-muted/40 p-2 text-xs">{recoveryKeyShown}</code>
              <Button onClick={() => { void navigator.clipboard?.writeText(recoveryKeyShown); }} variant="outline" size="sm">Copy</Button>
              <Button onClick={() => setRecoveryKeyShown(null)}>I have saved it</Button>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {aboutOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>About Bell</CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setAboutOpen(false)}>
                  <XIcon />
                </Button>
              </div>
              <CardDescription>Bell Cloud — the main Bell server.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <p>Bell is a secure chat, voice and community app. This server is Bell Cloud, the main Bell Relay run by Hatcat.</p>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Version</span>
                <span>Bell v0.1.0 (beta)</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Main website</span>
                <a className="text-primary hover:underline" href="https://bell.hatcat.me" target="_blank" rel="noreferrer">bell.hatcat.me</a>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Open hub (docs, files, repos)</span>
                <a className="text-primary hover:underline" href="https://open.bell.hatcat.me" target="_blank" rel="noreferrer">open.bell.hatcat.me</a>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Docs</span>
                <a className="text-primary hover:underline" href="https://docs.bell.hatcat.me" target="_blank" rel="noreferrer">docs.bell.hatcat.me</a>
              </div>
              <p className="text-xs text-muted-foreground">Check for updates and chat with the community on Bell Cloud.</p>
            </CardContent>
          </Card>
        </div>
      ) : null}
      {gifOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Send a GIF</CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setGifOpen(false)}>
                  <XIcon />
                </Button>
              </div>
              <CardDescription>Search and tap a GIF to send.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <input
                className="rounded-md border bg-background px-2.5 py-2 text-base sm:py-1.5 sm:text-sm"
                value={gifQuery}
                onChange={(e) => setGifQuery(e.target.value)}
                placeholder="Search GIFs"
                aria-label="GIF search"
              />
              {gifError ? <p className="text-xs text-muted-foreground">{gifError}</p> : null}
              <div className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto">
                {gifResults.map((url) => (
                  <button
                    key={url}
                    onClick={() => void handleSendGif(url)}
                    className="overflow-hidden rounded-md border hover:ring-2 hover:ring-primary"
                  >
                    <img src={url} alt="GIF" className="h-24 w-full object-cover" />
                  </button>
                ))}
              </div>
              {gifEnabled && gifResults.length === 0 && !gifError ? (
                <p className="text-xs text-muted-foreground">Type to search.</p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  )
}

export default App
