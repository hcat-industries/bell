import { useState } from "react"
import { MoonIcon, SunIcon, UserIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { type BellState } from "@/lib/bell"

export function SettingsPanel({
  state,
  onReset,
  dark,
  toggleDark,
  onApply,
}: {
  state: BellState
  onApply?: (next: BellState) => void
  onReset: () => void
  dark: boolean
  toggleDark: () => void
}) {
  const [aiKey, setAiKey] = useState(state.aiKey ?? "")
  const [aiProvider, setAiProvider] = useState(state.aiProvider ?? "openai")

  function saveAiKey() {
    if (!onApply) return
    onApply({ ...state, aiKey: aiKey.trim(), aiProvider })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="size-4 text-muted-foreground" />
            Account
          </CardTitle>
          <CardDescription>Your Bell account on this server.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Username</span>
            <Badge variant="secondary">{state.account?.username}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">User ID</span>
            <span className="truncate font-mono text-xs text-muted-foreground">{state.account?.userId}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Server</span>
            <span className="truncate text-xs text-muted-foreground">{state.serverUrl || "cloud.bell"}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Contacts</span>
            <Badge variant="outline">{state.contacts.length}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Light or dark theme.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" onClick={toggleDark}>
            {dark ? <SunIcon data-icon="inline-start" /> : <MoonIcon data-icon="inline-start" />}
            {dark ? "Use light mode" : "Use dark mode"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AI (bring your own key)</CardTitle>
          <CardDescription>Add your own API key if the server has none.</CardDescription>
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
          <Input
            type="password"
            value={aiKey}
            onChange={(e) => setAiKey(e.target.value)}
            placeholder="API key"
          />
          <Button size="sm" onClick={saveAiKey} disabled={!onApply}>
            Save AI key
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session</CardTitle>
          <CardDescription>Sign out of this device.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" size="sm" onClick={onReset}>
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}