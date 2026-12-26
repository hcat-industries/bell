import {
  Session,
  acceptCallOffer,
  acceptSession,
  b64u,
  createCallOffer,
  createInvite,
  createMoment,
  createPreKeyBundle,
  createPreKeyStore,
  bundleFromJson,
  bundleToJson,
  finishCall,
  generateIdentity,
  identityFromJson,
  identityToJson,
  momentShareLink,
  preKeyStoreFromJson,
  preKeyStoreToJson,
  randomBytesOf,
  shortUserId,
  startSession,
  utf8,
  xchachaOpen,
  xchachaSeal,
  type CallAnswer,
  type CallCipher,
  type CallOffer,
  type Identity,
  type InitMessage,
  type MessageEnvelope,
  type MomentAudience,
  type MomentRecipient,
  type PreKeyStore,
  type SealedMoment,
} from "@talkalot/core"

const STORAGE_PREFIX = "bell.account.v4:"
const LAST_KEY = "bell.last.v4"
const BACKUP_AD = utf8.encode("bell-backup-v1")
const BACKUP_ITERATIONS = 200_000

export interface Account {
  username: string
  userId: string
  identity: string
  prekeys: string
  token: string
  admin?: boolean
}

export interface Contact {
  username: string
  userId: string
  nickname?: string
  dhKey?: string
}

export interface BotConfig {
  id?: string
  username: string
  name: string
  avatar: string
  welcome: string
  help: string
}

export interface Invite {
  id: string
  to: string
  fromUsername: string
  fromUserId: string
  kind: "contact" | "space"
  nickname?: string
  space?: { name: string; code: string; description: string }
  at: number
}

export interface ChatMessage {
  id: string
  contact: string
  from: "me" | "them"
  kind: "text" | "gif"
  text?: string
  gifUrl?: string
  at: number
  replyTo?: string
  reactions?: Record<string, number>
}

export interface StoredMoment {
  sealed: string
  shareKey?: string
  audience: MomentAudience
  text: string
  createdAt: number
  expiresAt: number
}

export interface CallRecord {
  id: string
  username: string
  at: number
  missed: boolean
  duration?: number
  ongoing?: boolean
}

export interface SpaceChannel {
  id: string
  name: string
  type: "chat" | "voice" | "forum" | "showcase"
}

export interface SpacePost {
  id: string
  author: string
  text: string
  at: number
}

export interface SpaceShowcase {
  id: string
  title: string
  url: string
  description: string
}

export interface Space {
  id: string
  name: string
  code: string
  description: string
  banner: string
  color: string
  channels: SpaceChannel[]
  posts: SpacePost[]
  showcase: SpaceShowcase[]
  chatByChannel: Record<string, ChatMessage[]>
  members: string[]
  owner?: string
  joinedAt: number
}

export interface BellState {
  serverUrl: string
  account?: Account
  backupSalt: string
  backupIterations: number
  backupKey: string
  contacts: Contact[]
  sessions: Record<string, string>
  messages: ChatMessage[]
  moments: StoredMoment[]
  callHistory: CallRecord[]
  spaces: Space[]
  aiKey?: string
  aiProvider?: string
  setupDone: boolean
  bot?: BotConfig
  bots?: BotConfig[]
  seenUpdates?: string[]
  hiddenContacts: string[]
  lastRead: Record<string, number>
  callsSeenAt: number
  invites: Invite[]
}

export interface DirectoryUser {
  username: string
  userId: string
}

interface BackupEnvelope {
  v: 1
  kdf: string
  iterations: number
  salt: string
  nonce: string
  ciphertext: string
}

interface BackupPayload {
  v: 1
  username: string
  userId: string
  identity: string
  prekeys: string
  contacts: Contact[]
  sessions: Record<string, string>
  messages: ChatMessage[]
  moments: StoredMoment[]
  callHistory?: CallRecord[]
  spaces?: Space[]
  aiKey?: string
  aiProvider?: string
  setupDone?: boolean
  bot?: BotConfig
  bots?: BotConfig[]
  seenUpdates?: string[]
  hiddenContacts?: string[]
  lastRead?: Record<string, number>
  callsSeenAt?: number
}

/**
 * The Relay is the cloud service that hosts this page. An empty value means
 * "this same origin", so /v1 requests go to the server next to the app.
 */
export const DEFAULT_SERVER_URL = ""

function normalizeServer(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, "")
  if (!trimmed) return ""
  const lower = trimmed.toLowerCase()
  // "cloud.bell" (and the old "main.bell") always means the cloud Relay.
  if (
    lower === "cloud.bell" ||
    lower === "cloud.bell (cloud)" ||
    lower === "main.bell" ||
    lower === "main.bell (cloud)" ||
    lower === "main" ||
    lower === "cloud"
  )
    return ""
  if (lower.startsWith("cloud.bell/") || lower.startsWith("main.bell/")) return ""
  return /^https?:\/\//i.test(trimmed) ? trimmed : "http://" + trimmed
}

function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export function emptyState(serverUrl = DEFAULT_SERVER_URL): BellState {
  return {
    serverUrl: normalizeServer(serverUrl),
    backupSalt: "",
    backupIterations: BACKUP_ITERATIONS,
    backupKey: "",
    contacts: [],
    sessions: {},
    messages: [],
    moments: [],
    callHistory: [],
    spaces: [],
    aiKey: "",
    aiProvider: "",
    setupDone: true,
    hiddenContacts: [],
    lastRead: {},
    callsSeenAt: 0,
    invites: [],
  }
}

function accountStorageKey(username: string): string {
  return STORAGE_PREFIX + username
}

export function loadState(): BellState {
  try {
    const rawLast = localStorage.getItem(LAST_KEY)
    if (!rawLast) return emptyState()
    const username = (JSON.parse(rawLast) as { username?: string }).username
    if (!username) return emptyState()
    const raw = localStorage.getItem(accountStorageKey(username))
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw) as Partial<BellState>
    const base = emptyState()
    if (!parsed.account) return base
    return {
      ...base,
      account: parsed.account,
      backupSalt: parsed.backupSalt ?? "",
      backupIterations: parsed.backupIterations ?? BACKUP_ITERATIONS,
      backupKey: parsed.backupKey ?? "",
      contacts: parsed.contacts ?? [],
      sessions: parsed.sessions ?? {},
      messages: parsed.messages ?? [],
      moments: parsed.moments ?? [],
      callHistory: parsed.callHistory ?? [],
      spaces: parsed.spaces ?? [],
      aiKey: parsed.aiKey ?? "",
      aiProvider: parsed.aiProvider ?? "",
      setupDone: parsed.setupDone !== false,
      bot: parsed.bot,
      bots: parsed.bots ?? [],
      seenUpdates: parsed.seenUpdates ?? [],
      hiddenContacts: parsed.hiddenContacts ?? [],
      lastRead: parsed.lastRead ?? {},
      callsSeenAt: parsed.callsSeenAt ?? 0,
      invites: parsed.invites ?? [],
    }
  } catch {
    return emptyState()
  }
}

export function saveState(state: BellState): void {
  if (!state.account) return
  localStorage.setItem(accountStorageKey(state.account.username), JSON.stringify(state))
  localStorage.setItem(LAST_KEY, JSON.stringify({ username: state.account.username }))
}

export function clearState(state?: BellState): void {
  try {
    if (state?.account) localStorage.removeItem(accountStorageKey(state.account.username))
    localStorage.removeItem(LAST_KEY)
  } catch {
    // Nothing to clear.
  }
}

export function myIdentity(state: BellState): Identity | null {
  return state.account ? identityFromJson(state.account.identity) : null
}

// ---------- encrypted backup ----------

async function deriveBackupKey(password: string, saltB64: string, iterations: number): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey(
    "raw",
    utf8.encode(password) as unknown as BufferSource,
    "PBKDF2",
    false,
    ["deriveBits"],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: b64u.decode(saltB64) as unknown as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    material,
    256,
  )
  return new Uint8Array(bits)
}

function backupPayload(state: BellState): BackupPayload {
  const account = state.account
  if (!account) throw new Error("Sign in first.")
  return {
    v: 1,
    username: account.username,
    userId: account.userId,
    identity: account.identity,
    prekeys: account.prekeys,
    contacts: state.contacts,
    sessions: state.sessions,
    messages: state.messages,
    moments: state.moments,
    callHistory: state.callHistory,
    spaces: state.spaces,
    aiKey: state.aiKey,
    aiProvider: state.aiProvider,
    setupDone: state.setupDone,
    bot: state.bot,
    bots: state.bots ?? [],
    seenUpdates: state.seenUpdates ?? [],
    hiddenContacts: state.hiddenContacts,
    lastRead: state.lastRead,
    callsSeenAt: state.callsSeenAt,
  }
}

async function sealBackup(state: BellState): Promise<BackupEnvelope> {
  const key = b64u.decode(state.backupKey)
  const nonce = randomBytesOf(24)
  const ciphertext = xchachaSeal(key, nonce, utf8.encode(JSON.stringify(backupPayload(state))), BACKUP_AD)
  return {
    v: 1,
    kdf: "PBKDF2-SHA256",
    iterations: state.backupIterations,
    salt: state.backupSalt,
    nonce: b64u.encode(nonce),
    ciphertext: b64u.encode(ciphertext),
  }
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", utf8.encode(text) as unknown as BufferSource)
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

/** Push the password-encrypted state to the Relay. Failures are not fatal. */
export async function syncBackup(state: BellState): Promise<void> {
  const account = state.account
  if (!account || !state.backupKey) return
  try {
    const backup = await sealBackup(state)
    await fetch(state.serverUrl + "/v1/account/backup", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + account.token },
      body: JSON.stringify({ backup }),
    })
  } catch {
    // Local state is still saved. The next change will try again.
  }
}

// ---------- auth ----------

function authHeaders(token: string): Record<string, string> {
  return { authorization: "Bearer " + token }
}

export async function signUp(
  username: string,
  password: string,
  serverUrl: string,
): Promise<{ state: BellState; error?: string; recoveryKey?: string }> {
  const base = normalizeServer(serverUrl)
  const name = username.trim().toLowerCase().split("@")[0]
  if (!/^[a-z0-9_]{3,24}$/.test(name)) {
    return { state: emptyState(base), error: "Username must be 3-24 letters, numbers or underscores." }
  }
  if (password.length < 4) {
    return { state: emptyState(base), error: "Password must be at least 4 characters." }
  }

  const identity = generateIdentity()
  const store = createPreKeyStore(identity, 8)
  const bundle = JSON.parse(bundleToJson(createPreKeyBundle(identity, store))) as unknown
  const salt = b64u.encode(randomBytesOf(16))
  const key = await deriveBackupKey(password, salt, BACKUP_ITERATIONS)
  const account: Account = {
    username: name,
    userId: identity.userId,
    identity: identityToJson(identity),
    prekeys: preKeyStoreToJson(store),
    token: "",
  }
  const draft: BellState = {
    serverUrl: base,
    account,
    backupSalt: salt,
    backupIterations: BACKUP_ITERATIONS,
    backupKey: b64u.encode(key),
    contacts: [],
    sessions: {},
    messages: [],
    moments: [],
    callHistory: [],
    spaces: [],
    aiKey: "",
    aiProvider: "",
    setupDone: false,
    hiddenContacts: [],
    lastRead: {},
    callsSeenAt: 0,
    invites: [],
  }
  const publicBot = await fetchPublicSettings(base)
  const bot: BotConfig = {
    username: (publicBot.botUsername || "gabz").trim().toLowerCase(),
    name: publicBot.botName || "Bell Bot",
    avatar: publicBot.botAvatar || "",
    welcome: publicBot.botWelcome || "Welcome to Bell",
    help: publicBot.botHelp || "",
  }
  draft.bot = bot
  // Generate a recovery key so the user can reset their password later.
  const recoveryKey = Array.from(randomBytesOf(16))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
  const recoverySaltBytes = randomBytesOf(16)
  const recoverySalt = b64u.encode(recoverySaltBytes)
  const recoveryDerived = await deriveBackupKey(recoveryKey, recoverySalt, BACKUP_ITERATIONS)
  const backupKeyBytes = b64u.decode(draft.backupKey)
  const wrapNonce = randomBytesOf(24)
  const wrapped = xchachaSeal(recoveryDerived, wrapNonce, backupKeyBytes, BACKUP_AD)
  const recoveryWrappedKey = JSON.stringify({
    nonce: b64u.encode(wrapNonce),
    ciphertext: b64u.encode(wrapped),
  })
  const recoveryKeyHash = await sha256Hex(recoveryKey)

  const backup = await sealBackup(draft)

  let res: Response
  try {
    res = await fetch(base + "/v1/accounts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: name, password, userId: identity.userId, bundle, backup, recoveryKeyHash, recoverySalt, recoveryWrappedKey }),
    })
  } catch {
    return { state: emptyState(base), error: "Cannot reach the server. Check the server address." }
  }
  const data = (await res.json().catch(() => ({}))) as { token?: string; admin?: boolean; error?: string }
  if (!res.ok || typeof data.token !== "string") {
    return { state: emptyState(base), error: data.error ?? "Could not create the account." }
  }

  let next: BellState = { ...draft, account: { ...account, token: data.token, admin: Boolean(data.admin) } }

  // The configured bot is the default friend.
  const botUsername = bot.username || "gabz"
  if (botUsername !== name && !next.contacts.some((c) => c.username === botUsername)) {
    next = {
      ...next,
      contacts: [...next.contacts, { username: botUsername, userId: "bot:" + botUsername }],
    }
  }

  // Welcome bot message.
  if (botUsername !== name && !next.messages.some((m) => m.contact === botUsername && m.text === bot.welcome)) {
    next = {
      ...next,
      messages: [
        ...next.messages,
        {
          id: newId(),
          contact: botUsername,
          from: "them",
          kind: "text",
          text: bot.welcome,
          at: Date.now(),
        },
      ],
    }
  }

  saveState(next)
  return { state: next, recoveryKey }
}

export async function logIn(
  username: string,
  password: string,
  serverUrl: string,
): Promise<{ state: BellState; error?: string }> {
  const base = normalizeServer(serverUrl)
  const name = username.trim().toLowerCase().split("@")[0]
  if (!name || !password) {
    return { state: emptyState(base), error: "Enter a username and password." }
  }

  let res: Response
  try {
    res = await fetch(base + "/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: name, password }),
    })
  } catch {
    return { state: emptyState(base), error: "Cannot reach the server. Check the server address." }
  }
  const data = (await res.json().catch(() => ({}))) as {
    token?: string
    username?: string
    userId?: string
    backup?: BackupEnvelope | null
    admin?: boolean
    error?: string
  }
  if (!res.ok || typeof data.token !== "string" || typeof data.userId !== "string") {
    return { state: emptyState(base), error: data.error ?? "Wrong username or password." }
  }
  if (!data.backup) {
    return { state: emptyState(base), error: "This account has no saved data on the server." }
  }

  const backup = data.backup
  let payload: BackupPayload
  try {
    const key = await deriveBackupKey(password, backup.salt, backup.iterations)
    const plain = xchachaOpen(
      key,
      b64u.decode(backup.nonce),
      b64u.decode(backup.ciphertext),
      BACKUP_AD,
    )
    payload = JSON.parse(utf8.decode(plain)) as BackupPayload
    if (payload.v !== 1 || payload.userId !== data.userId) throw new Error("Wrong backup")
  } catch {
    return { state: emptyState(base), error: "Could not open your saved data. Try the password again." }
  }

  const state: BellState = {
    serverUrl: base,
    account: {
      username: data.username ?? name,
      userId: data.userId,
      identity: payload.identity,
      prekeys: payload.prekeys,
      token: data.token,
      admin: Boolean(data.admin) || (data.username ?? name) === "gabz",
    },
    backupSalt: backup.salt,
    backupIterations: backup.iterations,
    backupKey: b64u.encode(await deriveBackupKey(password, backup.salt, backup.iterations)),
    contacts: payload.contacts ?? [],
    sessions: payload.sessions ?? {},
    messages: payload.messages ?? [],
    moments: payload.moments ?? [],
    callHistory: payload.callHistory ?? [],
    spaces: payload.spaces ?? [],
    aiKey: payload.aiKey ?? "",
    aiProvider: payload.aiProvider ?? "",
    setupDone: payload.setupDone !== false,
    bot: payload.bot,
    bots: payload.bots ?? [],
    seenUpdates: payload.seenUpdates ?? [],
    hiddenContacts: payload.hiddenContacts ?? [],
    lastRead: payload.lastRead ?? {},
    callsSeenAt: payload.callsSeenAt ?? 0,
    invites: [],
  }
  saveState(state)
  return { state }
}

export async function recoverAccount(
  username: string,
  recoveryKey: string,
  newPassword: string,
  serverUrl: string,
): Promise<{ state: BellState; error?: string }> {
  const base = normalizeServer(serverUrl)
  const name = username.trim().toLowerCase().split("@")[0]
  if (!name || !recoveryKey || newPassword.length < 4) {
    return { state: emptyState(base), error: "Username, recovery key and a 4+ character password are required." }
  }

  // Step 1: verify recovery key and fetch old backup.
  let verifyRes: Response
  try {
    verifyRes = await fetch(base + "/v1/auth/recover/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: name, recoveryKey }),
    })
  } catch {
    return { state: emptyState(base), error: "Cannot reach the server." }
  }
  const verifyData = (await verifyRes.json().catch(() => ({}))) as {
    username?: string
    userId?: string
    backup?: BackupEnvelope | null
    recoveryWrappedKey?: string | null
    recoverySalt?: string | null
    admin?: boolean
    error?: string
  }
  if (!verifyRes.ok || typeof verifyData.userId !== "string" || !verifyData.backup || !verifyData.recoveryWrappedKey || !verifyData.recoverySalt) {
    return { state: emptyState(base), error: verifyData.error ?? "Could not verify the recovery key." }
  }

  // Unwrap the backup key with the recovery key.
  let oldBackupKey: Uint8Array
  try {
    const wrapped = JSON.parse(verifyData.recoveryWrappedKey) as { nonce: string; ciphertext: string }
    const recoveryDerived = await deriveBackupKey(recoveryKey, verifyData.recoverySalt, BACKUP_ITERATIONS)
    const plain = xchachaOpen(
      recoveryDerived,
      b64u.decode(wrapped.nonce),
      b64u.decode(wrapped.ciphertext),
      BACKUP_AD,
    )
    oldBackupKey = plain
  } catch {
    return { state: emptyState(base), error: "Could not open the recovery data." }
  }

  // Decrypt the old backup.
  const backup = verifyData.backup
  let payload: BackupPayload
  try {
    const plain = xchachaOpen(
      oldBackupKey,
      b64u.decode(backup.nonce),
      b64u.decode(backup.ciphertext),
      BACKUP_AD,
    )
    payload = JSON.parse(utf8.decode(plain)) as BackupPayload
    if (payload.v !== 1 || payload.userId !== verifyData.userId) throw new Error("bad")
  } catch {
    return { state: emptyState(base), error: "Could not open your saved data." }
  }

  // Build new state with new password.
  const newSalt = b64u.encode(randomBytesOf(16))
  const newKey = await deriveBackupKey(newPassword, newSalt, BACKUP_ITERATIONS)
  const account: Account = {
    username: verifyData.username ?? name,
    userId: verifyData.userId,
    identity: payload.identity,
    prekeys: payload.prekeys,
    token: "",
  }
  const draft: BellState = {
    serverUrl: base,
    account,
    backupSalt: newSalt,
    backupIterations: BACKUP_ITERATIONS,
    backupKey: b64u.encode(newKey),
    contacts: payload.contacts ?? [],
    sessions: payload.sessions ?? {},
    messages: payload.messages ?? [],
    moments: payload.moments ?? [],
    callHistory: payload.callHistory ?? [],
    spaces: payload.spaces ?? [],
    aiKey: payload.aiKey ?? "",
    aiProvider: payload.aiProvider ?? "",
    setupDone: payload.setupDone !== false,
    bot: payload.bot,
    bots: payload.bots ?? [],
    seenUpdates: payload.seenUpdates ?? [],
    hiddenContacts: payload.hiddenContacts ?? [],
    lastRead: payload.lastRead ?? {},
    callsSeenAt: payload.callsSeenAt ?? 0,
    invites: [],
  }
  const publicBot = await fetchPublicSettings(base)
  const bot: BotConfig = {
    username: (publicBot.botUsername || draft.bot?.username || "gabz").trim().toLowerCase(),
    name: publicBot.botName || draft.bot?.name || "Bell Bot",
    avatar: publicBot.botAvatar || draft.bot?.avatar || "",
    welcome: publicBot.botWelcome || draft.bot?.welcome || "Welcome to Bell",
    help: publicBot.botHelp || draft.bot?.help || "",
  }
  draft.bot = bot
  const newBackup = await sealBackup(draft)

  // Step 2: complete recovery on server.
  let completeRes: Response
  try {
    completeRes = await fetch(base + "/v1/auth/recover/complete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: name, recoveryKey, password: newPassword, backup: newBackup }),
    })
  } catch {
    return { state: emptyState(base), error: "Cannot reach the server." }
  }
  const completeData = (await completeRes.json().catch(() => ({}))) as { token?: string; admin?: boolean; error?: string }
  if (!completeRes.ok || typeof completeData.token !== "string") {
    return { state: emptyState(base), error: completeData.error ?? "Could not complete recovery." }
  }

  const next: BellState = {
    ...draft,
    account: { ...account, token: completeData.token, admin: Boolean(completeData.admin) || account.username === "gabz" },
  }
  saveState(next)
  return { state: next }
}

/** Mark the first-run setup as finished and save the change to the backup. */
export async function completeSetup(state: BellState): Promise<BellState> {
  const next: BellState = { ...state, setupDone: true }
  saveState(next)
  await syncBackup(next)
  return next
}

// ---------- server directory ----------

export async function searchUsers(serverUrl: string, query: string): Promise<DirectoryUser[]> {
  try {
    const res = await fetch(
      normalizeServer(serverUrl) + "/v1/users?search=" + encodeURIComponent(query.trim()),
    )
    if (!res.ok) return []
    const data = (await res.json()) as { users?: DirectoryUser[] }
    return Array.isArray(data.users) ? data.users : []
  } catch {
    return []
  }
}

export async function addContact(
  state: BellState,
  user: DirectoryUser,
): Promise<{ state: BellState; error?: string }> {
  if (!state.account) return { state, error: "Sign in first." }
  if (user.username === state.account.username) return { state, error: "That is you." }
  if (state.contacts.some((c) => c.username === user.username)) {
    return { state, error: "Already a contact." }
  }
  const next: BellState = {
    ...state,
    contacts: [...state.contacts, { username: user.username, userId: user.userId }],
  }
  saveState(next)
  await syncBackup(next)
  return { state: next }
}

// ---------- bundles ----------

interface RelayBundle {
  userId: string
  signingKey: string
  dhKey: string
  signedPreKey: { id: number; pub: string; signature: string }
  oneTimePreKey?: { id: number; pub: string }
  signature: string
}

async function fetchBundle(state: BellState, userId: string, peek: boolean): Promise<RelayBundle> {
  const account = state.account
  if (!account) throw new Error("Sign in first.")
  const res = await fetch(
    state.serverUrl +
      "/v1/users/" +
      encodeURIComponent(userId) +
      "/bundle" +
      (peek ? "?consume=0" : ""),
    { headers: authHeaders(account.token) },
  )
  const data = (await res.json().catch(() => ({}))) as Partial<RelayBundle> & { error?: string }
  if (!res.ok) throw new Error(data.error ?? "Could not get the contact's keys.")
  return data as RelayBundle
}

/** Publish a fresh bundle so others can still start chats after we use a one-time key. */
async function publishBundle(state: BellState): Promise<void> {
  const account = state.account
  const me = myIdentity(state)
  if (!account || !me) return
  try {
    const store = preKeyStoreFromJson(account.prekeys)
    const bundle = JSON.parse(bundleToJson(createPreKeyBundle(me, store))) as unknown
    await fetch(state.serverUrl + "/v1/users/" + encodeURIComponent(account.userId) + "/bundle", {
      method: "POST",
      headers: { "content-type": "application/json", ...authHeaders(account.token) },
      body: JSON.stringify(bundle),
    })
  } catch {
    // The old bundle stays available. A later change will publish again.
  }
}

// ---------- chat ----------

export type OutgoingPayload = { kind: "text"; text: string } | { kind: "gif"; gifUrl: string }

export async function sendChat(
  state: BellState,
  contactUsername: string,
  payload: OutgoingPayload,
): Promise<{ state: BellState; error?: string }> {
  const account = state.account
  const me = myIdentity(state)
  if (!account || !me) return { state, error: "Sign in first." }
  let contact = state.contacts.find((c) => c.username === contactUsername)
  let nextContacts = state.contacts
  if (!contact) {
    // Allow messaging anyone on this server: look them up first.
    try {
      const users = await searchUsers(state.serverUrl, contactUsername)
      const found = users.find((u) => u.username === contactUsername.trim().toLowerCase())
      if (found) {
        contact = { username: found.username, userId: found.userId }
        nextContacts = [...state.contacts, contact]
      }
    } catch {
      // Fall through to the error below.
    }
  }
  const bot = findBot(state, contactUsername)
  if (!contact && bot) {
    contact = { username: contactUsername, userId: "bot:" + contactUsername }
    nextContacts = [...state.contacts, contact]
  }
  if (!contact) return { state, error: "Pick a contact first." }

  // Bots are not encrypted accounts. They reply with help and save messages to the bot inbox.
  if (bot && contact.username === bot.username) {
    const text = payload.kind === "gif" ? "[GIF] " + (payload.gifUrl ?? "") : payload.text
    try {
      await fetch(state.serverUrl + "/v1/bot/inbox", {
        method: "POST",
        headers: { "content-type": "application/json", ...authHeaders(account.token) },
        body: JSON.stringify({ text, to: contact.username }),
      })
    } catch {
      // The local chat still works when the inbox is offline.
    }
    const at = Date.now()
    const mine: ChatMessage =
      payload.kind === "gif"
        ? { id: newId(), contact: contact.username, from: "me", kind: "gif", gifUrl: payload.gifUrl, at }
        : { id: newId(), contact: contact.username, from: "me", kind: "text", text: payload.text, at }
    const replies: ChatMessage[] = []
    const lower = (payload.kind === "text" ? payload.text : "").toLowerCase()
    if (lower.includes("help")) {
      replies.push({
        id: newId(),
        contact: contact.username,
        from: "them",
        kind: "text",
        text: bot.help || "Bell help is not set up yet.",
        at: at + 1,
      })
    } else if (!state.messages.some((m) => m.contact === contact!.username && m.from === "me")) {
      replies.push({ id: newId(), contact: contact.username, from: "them", kind: "text", text: bot.welcome, at: at + 1 })
    }
    const next: BellState = {
      ...state,
      contacts: nextContacts,
      messages: [...state.messages, mine, ...replies],
    }
    saveState(next)
    await syncBackup(next)
    return { state: next }
  }

  let session: Session
  let init: InitMessage | undefined
  const saved = state.sessions[contact.userId]
  if (saved) {
    session = Session.fromJSON(saved)
  } else {
    try {
      const bundle = bundleFromJson(JSON.stringify(await fetchBundle(state, contact.userId, false)))
      const started = startSession(me, bundle)
      session = started.session
      init = started.init
    } catch (err) {
      return { state, error: err instanceof Error ? err.message : "Could not start a secure chat." }
    }
  }

  let envelope: MessageEnvelope
  try {
    envelope = session.encrypt(JSON.stringify(payload))
  } catch {
    return { state, error: "The message could not be encrypted." }
  }

  const wire = init
    ? { type: "bell/init-msg", from: account.userId, fromUsername: account.username, init, envelope }
    : { type: "bell/msg", from: account.userId, fromUsername: account.username, envelope }

  try {
    const res = await fetch(state.serverUrl + "/v1/mailboxes/" + encodeURIComponent(contact.userId), {
      method: "POST",
      headers: { "content-type": "application/json", ...authHeaders(account.token) },
      body: JSON.stringify(wire),
    })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      return { state, error: data.error ?? "Could not send the message." }
    }
  } catch {
    return { state, error: "Cannot reach the server." }
  }

  const at = Date.now()
  const message: ChatMessage =
    payload.kind === "gif"
      ? { id: newId(), contact: contact.username, from: "me", kind: "gif", gifUrl: payload.gifUrl, at }
      : { id: newId(), contact: contact.username, from: "me", kind: "text", text: payload.text, at }

  const next: BellState = {
    ...state,
    contacts: nextContacts,
    sessions: { ...state.sessions, [contact.userId]: session.toJSON() },
    messages: [...state.messages, message],
  }
  saveState(next)
  await syncBackup(next)
  return { state: next }
}

interface IncomingWire {
  type?: string
  from?: string
  fromUsername?: string
  init?: InitMessage
  envelope?: MessageEnvelope
}

interface MailboxItem {
  id: string
  at: number
  envelope: IncomingWire
}

export async function receiveMessages(
  state: BellState,
): Promise<{ state: BellState; changed: boolean; error?: string }> {
  const account = state.account
  const me = myIdentity(state)
  if (!account || !me) return { state, changed: false }

  let res: Response
  try {
    res = await fetch(state.serverUrl + "/v1/mailboxes/" + encodeURIComponent(account.userId), {
      headers: authHeaders(account.token),
    })
  } catch {
    return { state, changed: false, error: "Cannot reach the server." }
  }
  if (!res.ok) return { state, changed: false }
  const data = (await res.json().catch(() => ({}))) as { envelopes?: MailboxItem[] }
  const items = Array.isArray(data.envelopes) ? data.envelopes : []
  if (items.length === 0) return { state, changed: false }

  const store: PreKeyStore = preKeyStoreFromJson(account.prekeys)
  const sessions: Record<string, string> = { ...state.sessions }
  const messages: ChatMessage[] = [...state.messages]
  const contacts: Contact[] = [...state.contacts]
  const handledIds: string[] = []
  let prekeysChanged = false
  let changed = false

  for (const item of items) {
    const wire = item?.envelope
    if (!wire || typeof wire.type !== "string") {
      handledIds.push(item.id)
      continue
    }
    try {
      const from = typeof wire.from === "string" ? wire.from : ""
      if (!from) continue

      let session: Session
      if (wire.type === "bell/init-msg") {
        if (!wire.init || !wire.envelope) {
          handledIds.push(item.id)
          continue
        }
        session = acceptSession(me, store, wire.init)
        prekeysChanged = true
      } else if (wire.type === "bell/msg") {
        const saved = sessions[from]
        // Wait for the init message that starts this session.
        if (!saved) continue
        session = Session.fromJSON(saved)
      } else {
        handledIds.push(item.id)
        continue
      }

      if (!wire.envelope) {
        handledIds.push(item.id)
        continue
      }
      const plain = session.decrypt(wire.envelope)
      const payload = JSON.parse(plain) as { kind?: string; text?: string; gifUrl?: string }

      let contact = contacts.find((c) => c.userId === from)
      if (!contact) {
        const username =
          typeof wire.fromUsername === "string" && wire.fromUsername
            ? wire.fromUsername
            : shortUserId(from)
        contact = { username, userId: from }
        contacts.push(contact)
      }

      const at = Number.isFinite(item.at) ? item.at : Date.now()
      const isGif = payload.kind === "gif" && typeof payload.gifUrl === "string"
      messages.push(
        isGif
          ? { id: newId(), contact: contact.username, from: "them", kind: "gif", gifUrl: payload.gifUrl, at }
          : {
              id: newId(),
              contact: contact.username,
              from: "them",
              kind: "text",
              text: typeof payload.text === "string" ? payload.text : "",
              at,
            },
      )
      sessions[from] = session.toJSON()
      handledIds.push(item.id)
      changed = true
    } catch {
      // Keep the envelope in the mailbox so it can be tried again later.
    }
  }

  for (const id of handledIds) {
    await fetch(
      state.serverUrl +
        "/v1/mailboxes/" +
        encodeURIComponent(account.userId) +
        "/" +
        encodeURIComponent(id),
      { method: "DELETE", headers: authHeaders(account.token) },
    ).catch(() => {})
  }

  if (!changed) return { state, changed: false }

  const next: BellState = {
    ...state,
    account: prekeysChanged ? { ...account, prekeys: preKeyStoreToJson(store) } : account,
    contacts,
    sessions,
    messages,
  }
  saveState(next)
  await syncBackup(next)
  if (prekeysChanged) await publishBundle(next)
  return { state: next, changed: true }
}

// ---------- moments ----------

export async function createMyMoment(
  state: BellState,
  text: string,
  audience: MomentAudience,
): Promise<{ state: BellState; error?: string }> {
  const trimmed = text.trim()
  if (!trimmed) return { state, error: "Write something first." }
  const me = myIdentity(state)
  if (!me) return { state, error: "Sign in first." }

  const contacts = [...state.contacts]
  const recipients: MomentRecipient[] = []
  if (audience === "contacts") {
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i]
      if (!contact.dhKey) {
        try {
          const bundle = await fetchBundle(state, contact.userId, true)
          if (typeof bundle.dhKey === "string") {
            contacts[i] = { ...contact, dhKey: bundle.dhKey }
          }
        } catch {
          // Skip contacts whose keys are not available.
        }
      }
      const dhKey = contacts[i].dhKey
      if (dhKey) recipients.push({ userId: contacts[i].userId, dhKey: b64u.decode(dhKey) })
    }
  }

  const { moment, shareKey } = createMoment(me, trimmed, { audience, recipients })
  const stored: StoredMoment = {
    sealed: JSON.stringify(moment),
    ...(shareKey ? { shareKey } : {}),
    audience,
    text: trimmed,
    createdAt: moment.createdAt,
    expiresAt: moment.expiresAt,
  }
  const next: BellState = { ...state, contacts, moments: [stored, ...state.moments] }
  saveState(next)
  await syncBackup(next)
  return { state: next }
}

export function momentLink(item: StoredMoment): string | null {
  if (!item.shareKey) return null
  return momentShareLink(JSON.parse(item.sealed) as SealedMoment, item.shareKey)
}

// ---------- voice call (local sealed loopback) ----------

export interface VoiceCallSession {
  callId: string
  offer: CallOffer
  answer: CallAnswer
  caller: CallCipher
  callee: CallCipher
}

export function startVoiceCall(state: BellState): VoiceCallSession {
  const me = myIdentity(state)
  const contact = state.contacts[0]
  if (!me || !contact) throw new Error("Add a contact first.")
  // The other side of this local loopback uses a fresh key pair.
  const them = generateIdentity()
  const { offer, pending } = createCallOffer(me)
  const { answer, call: callee } = acceptCallOffer(them, offer)
  const caller = finishCall(pending, answer, offer)
  return { callId: offer.callId, offer, answer, caller, callee }
}

// ---------- gif search (through the Relay) ----------

export interface PublicSettings {
  logo: string
  background: string
  theme: string
  gifEnabled: boolean
  aiEnabled: boolean
  aiProvider: string
  botUsername: string
  botName: string
  botAvatar: string
  botWelcome: string
  botHelp: string
}

const EMPTY_PUBLIC_SETTINGS: PublicSettings = {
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
}

export async function fetchPublicSettings(serverUrl: string): Promise<PublicSettings> {
  try {
    const res = await fetch(normalizeServer(serverUrl) + "/v1/settings/public")
    if (!res.ok) return { ...EMPTY_PUBLIC_SETTINGS }
    const data = (await res.json()) as Partial<PublicSettings>
    return {
      logo: typeof data.logo === "string" ? data.logo : "",
      background: typeof data.background === "string" ? data.background : "",
      theme: typeof data.theme === "string" ? data.theme : "",
      gifEnabled: Boolean(data.gifEnabled),
      aiEnabled: Boolean(data.aiEnabled),
      aiProvider: typeof data.aiProvider === "string" ? data.aiProvider : "",
      botUsername: typeof data.botUsername === "string" ? data.botUsername : "",
      botName: typeof data.botName === "string" ? data.botName : "",
      botAvatar: typeof data.botAvatar === "string" ? data.botAvatar : "",
      botWelcome: typeof data.botWelcome === "string" ? data.botWelcome : "",
      botHelp: typeof data.botHelp === "string" ? data.botHelp : "",
    }
  } catch {
    return { ...EMPTY_PUBLIC_SETTINGS }
  }
}

export async function fetchGifConfig(serverUrl: string): Promise<{ relay: string; gifEnabled: boolean }> {
  try {
    const res = await fetch(normalizeServer(serverUrl) + "/v1/config")
    if (!res.ok) return { relay: "", gifEnabled: false }
    const data = (await res.json()) as { relay?: string; gifEnabled?: boolean }
    return { relay: typeof data.relay === "string" ? data.relay : "", gifEnabled: Boolean(data.gifEnabled) }
  } catch {
    return { relay: "", gifEnabled: false }
  }
}

export async function searchGifs(
  serverUrl: string,
  query: string,
): Promise<{ urls: string[]; error?: string }> {
  try {
    const res = await fetch(
      normalizeServer(serverUrl) + "/v1/gifs/search?q=" + encodeURIComponent(query.trim()),
    )
    const data = (await res.json().catch(() => ({}))) as { urls?: string[]; error?: string }
    if (!res.ok) {
      return { urls: [], error: data.error ?? "GIF search is not available." }
    }
    return { urls: Array.isArray(data.urls) ? data.urls : [] }
  } catch {
    return { urls: [], error: "Cannot reach the server." }
  }
}

export { shortUserId, createInvite }

// ---------- spaces & calls helpers ----------

function newSpaceCode(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase()
}

export function createSpace(
  state: BellState,
  name: string,
  description = "",
): BellState {
  const id = newId()
  const code = newSpaceCode()
  const space: Space = {
    id,
    name: name.trim() || "New space",
    code,
    description: description.trim(),
    banner: "",
    color: "#6366f1",
    channels: [{ id: newId(), name: "general", type: "chat" }],
    posts: [],
    showcase: [],
    chatByChannel: {},
    members: state.account ? [state.account.username] : [],
    owner: state.account?.username,
    joinedAt: Date.now(),
  }
  const next: BellState = { ...state, spaces: [space, ...state.spaces] }
  saveState(next)
  void syncBackup(next)
  return next
}

export function joinSpaceByCode(
  state: BellState,
  code: string,
): { state: BellState; error?: string } {
  const clean = code.trim().toUpperCase()
  if (!clean) return { state, error: "Enter a code." }
  // Local demo: a space with this code must already exist on this device.
  const existing = state.spaces.find((s) => s.code === clean)
  if (existing) return { state, error: "You already have this space." }
  // Create a placeholder joined space so the UI works offline.
  const id = newId()
  const space: Space = {
    id,
    name: "Joined space " + clean,
    code: clean,
    description: "Joined with code " + clean,
    banner: "",
    color: "#22c55e",
    channels: [{ id: newId(), name: "general", type: "chat" }],
    posts: [],
    showcase: [],
    chatByChannel: {},
    members: state.account ? [state.account.username] : [],
    joinedAt: Date.now(),
  }
  const next: BellState = { ...state, spaces: [space, ...state.spaces] }
  saveState(next)
  void syncBackup(next)
  return { state: next }
}

export function updateSpace(
  state: BellState,
  spaceId: string,
  patch: Partial<Space>,
): BellState {
  const next: BellState = {
    ...state,
    spaces: state.spaces.map((s) => (s.id === spaceId ? { ...s, ...patch } : s)),
  }
  saveState(next)
  void syncBackup(next)
  return next
}

export function deleteSpace(
  state: BellState,
  spaceId: string,
): BellState {
  const next: BellState = { ...state, spaces: state.spaces.filter((s) => s.id !== spaceId) }
  saveState(next)
  void syncBackup(next)
  return next
}

export function deleteSpaceChannel(
  state: BellState,
  spaceId: string,
  channelId: string,
): BellState {
  const next: BellState = {
    ...state,
    spaces: state.spaces.map((s) =>
      s.id === spaceId ? { ...s, channels: s.channels.filter((c) => c.id !== channelId) } : s,
    ),
  }
  saveState(next)
  void syncBackup(next)
  return next
}

export function addSpaceChannel(
  state: BellState,
  spaceId: string,
  name: string,
  type: SpaceChannel["type"],
): BellState {
  const channel: SpaceChannel = { id: newId(), name: name.trim() || "new-channel", type }
  const next: BellState = {
    ...state,
    spaces: state.spaces.map((s) =>
      s.id === spaceId ? { ...s, channels: [...s.channels, channel] } : s,
    ),
  }
  saveState(next)
  void syncBackup(next)
  return next
}

export function addSpacePost(
  state: BellState,
  spaceId: string,
  text: string,
  author: string,
): BellState {
  const post: SpacePost = { id: newId(), author, text: text.trim(), at: Date.now() }
  const next: BellState = {
    ...state,
    spaces: state.spaces.map((s) =>
      s.id === spaceId ? { ...s, posts: [post, ...s.posts] } : s,
    ),
  }
  saveState(next)
  void syncBackup(next)
  return next
}

export function addSpaceShowcase(
  state: BellState,
  spaceId: string,
  title: string,
  url: string,
  description: string,
): BellState {
  const item: SpaceShowcase = { id: newId(), title: title.trim(), url: url.trim(), description: description.trim() }
  const next: BellState = {
    ...state,
    spaces: state.spaces.map((s) =>
      s.id === spaceId ? { ...s, showcase: [item, ...s.showcase] } : s,
    ),
  }
  saveState(next)
  void syncBackup(next)
  return next
}

export function addSpaceChatMessage(
  state: BellState,
  spaceId: string,
  channelId: string,
  message: ChatMessage,
): BellState {
  const next: BellState = {
    ...state,
    spaces: state.spaces.map((s) => {
      if (s.id !== spaceId) return s
      const list = s.chatByChannel[channelId] ?? []
      return { ...s, chatByChannel: { ...s.chatByChannel, [channelId]: [...list, message] } }
    }),
  }
  saveState(next)
  void syncBackup(next)
  return next
}

export function addReaction(
  state: BellState,
  messageId: string,
  emoji: string,
): BellState {
  const next: BellState = {
    ...state,
    messages: state.messages.map((m) => {
      if (m.id !== messageId) return m
      const r = { ...(m.reactions ?? {}) }
      r[emoji] = (r[emoji] ?? 0) + 1
      return { ...m, reactions: r }
    }),
  }
  saveState(next)
  void syncBackup(next)
  return next
}

export function recordCall(
  state: BellState,
  username: string,
  missed: boolean,
  duration?: number,
): BellState {
  const rec: CallRecord = { id: newId(), username, at: Date.now(), missed, duration }
  const next: BellState = { ...state, callHistory: [rec, ...state.callHistory].slice(0, 100) }
  saveState(next)
  void syncBackup(next)
  return next
}

// ---------- contacts: nicknames, unread, hidden ----------

export function allBots(state: BellState): BotConfig[] {
  const official = state.bot ?? {
    username: "gabz",
    name: "Bell Bot",
    avatar: "",
    welcome: "Welcome to Bell",
    help: "",
  }
  const list: BotConfig[] = [
    { ...official, id: "official", username: (official.username || "gabz").trim().toLowerCase() },
  ]
  for (const b of state.bots ?? []) {
    if (b.username && !list.some((x) => x.username === b.username)) list.push(b)
  }
  return list
}

export function findBot(state: BellState, username: string): BotConfig | undefined {
  const name = username.trim().toLowerCase()
  return allBots(state).find((b) => b.username === name)
}

export function contactName(state: BellState, contact: Contact): string {
  if (contact.nickname) return contact.nickname
  const bot = findBot(state, contact.username)
  if (bot && bot.name) return bot.name
  return contact.username
}

export async function fetchBots(serverUrl: string): Promise<BotConfig[]> {
  try {
    const res = await fetch(normalizeServer(serverUrl) + "/v1/bots")
    if (!res.ok) return []
    const data = (await res.json()) as {
      bots?: Array<{ id?: string; username?: string; name?: string; avatar?: string; welcome?: string; help?: string; official?: boolean }>
    }
    return (Array.isArray(data.bots) ? data.bots : [])
      .filter((b) => b && typeof b.username === "string" && !b.official)
      .map((b) => ({
        id: b.id,
        username: (b.username as string).trim().toLowerCase(),
        name: b.name || (b.username as string),
        avatar: b.avatar || "",
        welcome: b.welcome || "",
        help: b.help || "",
      }))
  } catch {
    return []
  }
}

export async function fetchBotUpdates(
  state: BellState,
): Promise<{ state: BellState; changed: boolean }> {
  const account = state.account
  if (!account) return { state, changed: false }
  let data: {
    updates?: Array<{ id?: string; botUsername?: string; text?: string; at?: number }>
    messages?: Array<{ id?: string; botUsername?: string; text?: string; at?: number }>
  } = {}
  try {
    const [res, mres] = await Promise.all([
      fetch(state.serverUrl + "/v1/bot/updates", { headers: authHeaders(account.token) }),
      fetch(state.serverUrl + "/v1/bot/messages", { headers: authHeaders(account.token) }),
    ])
    if (!res.ok && !mres.ok) return { state, changed: false }
    if (res.ok) data = { ...data, ...((await res.json().catch(() => ({}))) as object) }
    if (mres.ok) {
      const m = (await mres.json().catch(() => ({}))) as { messages?: typeof data.messages }
      data.messages = Array.isArray(m.messages) ? m.messages : []
    }
  } catch {
    return { state, changed: false }
  }
  const updates = Array.isArray(data.updates) ? data.updates : []
  const seen = new Set(state.seenUpdates ?? [])
  const bots = allBots(state)
  const contacts = [...state.contacts]
  const messages = [...state.messages]
  let changed = false
  for (const u of [...updates].reverse()) {
    if (!u || typeof u.id !== "string" || typeof u.botUsername !== "string" || typeof u.text !== "string") continue
    if (seen.has(u.id)) continue
    const bot = bots.find((b) => b.username === u.botUsername)
    if (!bot) continue
    if (!contacts.some((c) => c.username === u.botUsername)) {
      contacts.push({ username: u.botUsername, userId: "bot:" + u.botUsername })
    }
    const msgId = "update:" + u.id
    if (!messages.some((m) => m.id === msgId)) {
      messages.push({
        id: msgId,
        contact: u.botUsername,
        from: "them",
        kind: "text",
        text: u.text,
        at: Number.isFinite(u.at) ? (u.at as number) : Date.now(),
      })
    }
    seen.add(u.id)
    changed = true
  }
  for (const m of [...(Array.isArray(data.messages) ? data.messages : [])].reverse()) {
    if (!m || typeof m.id !== "string" || typeof m.botUsername !== "string" || typeof m.text !== "string") continue
    const key = "msg:" + m.id
    if (seen.has(key)) continue
    const bot = bots.find((b) => b.username === m.botUsername)
    if (!bot) continue
    if (!contacts.some((c) => c.username === m.botUsername)) {
      contacts.push({ username: m.botUsername, userId: "bot:" + m.botUsername })
    }
    const msgId = "botmsg:" + m.id
    if (!messages.some((x) => x.id === msgId)) {
      messages.push({
        id: msgId,
        contact: m.botUsername,
        from: "them",
        kind: "text",
        text: m.text,
        at: Number.isFinite(m.at) ? (m.at as number) : Date.now(),
      })
    }
    seen.add(key)
    changed = true
  }
  if (!changed) return { state, changed: false }
  const next: BellState = { ...state, contacts, messages, seenUpdates: [...seen] }
  saveState(next)
  await syncBackup(next)
  return { state: next, changed: true }
}

export function setNickname(state: BellState, username: string, nickname: string): BellState {
  const clean = nickname.trim().slice(0, 40)
  const next: BellState = {
    ...state,
    contacts: state.contacts.map((c) =>
      c.username === username ? { ...c, nickname: clean || undefined } : c,
    ),
  }
  saveState(next)
  void syncBackup(next)
  return next
}

export function unreadCount(state: BellState, username: string): number {
  const since = state.lastRead[username] ?? 0
  let count = 0
  for (const m of state.messages) {
    if (m.contact === username && m.from === "them" && m.at > since) count += 1
  }
  return count
}

export function totalUnread(state: BellState): number {
  let total = 0
  for (const c of state.contacts) total += unreadCount(state, c.username)
  return total
}

export function markRead(state: BellState, username: string): BellState {
  const next: BellState = { ...state, lastRead: { ...state.lastRead, [username]: Date.now() } }
  saveState(next)
  return next
}

export function toggleHidden(state: BellState, username: string): BellState {
  const hidden = state.hiddenContacts.includes(username)
    ? state.hiddenContacts.filter((u) => u !== username)
    : [...state.hiddenContacts, username]
  const next: BellState = { ...state, hiddenContacts: hidden }
  saveState(next)
  void syncBackup(next)
  return next
}

export function markCallsSeen(state: BellState): BellState {
  const next: BellState = { ...state, callsSeenAt: Date.now() }
  saveState(next)
  void syncBackup(next)
  return next
}

// ---------- invites ----------

export async function fetchInvites(
  state: BellState,
): Promise<{ state: BellState; changed: boolean }> {
  const account = state.account
  if (!account) return { state, changed: false }
  try {
    const res = await fetch(state.serverUrl + "/v1/invites", { headers: authHeaders(account.token) })
    if (!res.ok) return { state, changed: false }
    const data = (await res.json().catch(() => ({}))) as { invites?: Invite[] }
    const invites = Array.isArray(data.invites) ? data.invites : []
    const prev = JSON.stringify((state.invites ?? []).map((i) => i.id))
    const now = JSON.stringify(invites.map((i) => i.id))
    if (prev === now) return { state, changed: false }
    const next: BellState = { ...state, invites }
    saveState(next)
    return { state: next, changed: true }
  } catch {
    return { state, changed: false }
  }
}

export async function sendInvite(
  state: BellState,
  toUsername: string,
  nickname = "",
): Promise<{ state: BellState; error?: string }> {
  const account = state.account
  if (!account) return { state, error: "Sign in first." }
  const to = toUsername.trim().toLowerCase().split("@")[0]
  if (!/^[a-z0-9_]{3,24}$/.test(to)) return { state, error: "Enter a valid username." }
  if (to === account.username) return { state, error: "That is you." }
  const users = await searchUsers(state.serverUrl, to)
  const found = users.find((u) => u.username === to)
  try {
    const res = await fetch(state.serverUrl + "/v1/invites", {
      method: "POST",
      headers: { "content-type": "application/json", ...authHeaders(account.token) },
      body: JSON.stringify({ to, kind: "contact", nickname: nickname.trim() }),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) return { state, error: data.error ?? "Could not send the invite." }
  } catch {
    return { state, error: "Cannot reach the server." }
  }
  const existing = state.contacts.find((c) => c.username === to)
  const contacts: Contact[] = existing
    ? state.contacts.map((c) =>
        c.username === to ? { ...c, nickname: nickname.trim() || c.nickname } : c,
      )
    : [
        ...state.contacts,
        { username: to, userId: found?.userId ?? "invite:" + to, nickname: nickname.trim() || undefined },
      ]
  const next: BellState = { ...state, contacts, hiddenContacts: state.hiddenContacts.filter((u) => u !== to) }
  saveState(next)
  await syncBackup(next)
  return { state: next }
}

export async function sendSpaceInvite(
  state: BellState,
  space: Space,
  toUsername: string,
): Promise<{ state: BellState; error?: string }> {
  const account = state.account
  if (!account) return { state, error: "Sign in first." }
  const to = toUsername.trim().toLowerCase().split("@")[0]
  if (!to) return { state, error: "Enter a username." }
  if (to === account.username) return { state, error: "That is you." }
  try {
    const res = await fetch(state.serverUrl + "/v1/invites", {
      method: "POST",
      headers: { "content-type": "application/json", ...authHeaders(account.token) },
      body: JSON.stringify({
        to,
        kind: "space",
        space: { name: space.name, code: space.code, description: space.description },
      }),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) return { state, error: data.error ?? "Could not send the invite." }
  } catch {
    return { state, error: "Cannot reach the server." }
  }
  return { state }
}

export async function acceptInvite(
  state: BellState,
  invite: Invite,
): Promise<{ state: BellState; error?: string }> {
  const account = state.account
  if (!account) return { state, error: "Sign in first." }
  try {
    const res = await fetch(
      state.serverUrl + "/v1/invites/" + encodeURIComponent(invite.id) + "/accept",
      { method: "POST", headers: authHeaders(account.token) },
    )
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) return { state, error: data.error ?? "Could not accept the invite." }
  } catch {
    return { state, error: "Cannot reach the server." }
  }
  let next: BellState = { ...state, invites: state.invites.filter((i) => i.id !== invite.id) }
  if (invite.kind === "space" && invite.space) {
    const code = invite.space.code || invite.id.slice(0, 6).toUpperCase()
    const exists = next.spaces.some((s) => s.code === code)
    if (!exists) {
      const space: Space = {
        id: newId(),
        name: invite.space.name || "Shared space",
        code,
        description: invite.space.description || "",
        banner: "",
        color: "#22c55e",
        channels: [{ id: newId(), name: "general", type: "chat" }],
        posts: [],
        showcase: [],
        chatByChannel: {},
        members: [account.username, invite.fromUsername],
        owner: invite.fromUsername,
        joinedAt: Date.now(),
      }
      next = { ...next, spaces: [space, ...next.spaces] }
    }
  } else {
    const exists = next.contacts.some((c) => c.username === invite.fromUsername)
    if (!exists) {
      next = {
        ...next,
        contacts: [
          ...next.contacts,
          { username: invite.fromUsername, userId: invite.fromUserId },
        ],
      }
    }
  }
  saveState(next)
  await syncBackup(next)
  return { state: next }
}

export async function declineInvite(
  state: BellState,
  invite: Invite,
): Promise<{ state: BellState; error?: string }> {
  const account = state.account
  if (!account) return { state, error: "Sign in first." }
  try {
    await fetch(
      state.serverUrl + "/v1/invites/" + encodeURIComponent(invite.id) + "/decline",
      { method: "POST", headers: authHeaders(account.token) },
    )
  } catch {
    return { state, error: "Cannot reach the server." }
  }
  const next: BellState = { ...state, invites: state.invites.filter((i) => i.id !== invite.id) }
  saveState(next)
  return { state: next }
}

