import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { type BellState } from "@/lib/bell"

interface Msg { role: "user" | "assistant"; content: string }

export function AiChat({ state }: { state: BellState }) {
  const [messages, setMessages] = useState<Msg[]>([])
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function send() {
    const text = draft.trim()
    if (!text) return
    setDraft("")
    const next = [...messages, { role: "user" as const, content: text }]
    setMessages(next)
    setBusy(true)
    setError("")
    try {
      const res = await fetch(state.serverUrl + "/v1/ai/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + (state.account?.token ?? ""),
        },
        body: JSON.stringify({
          messages: next,
          apiKey: state.aiKey || undefined,
          provider: state.aiProvider || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? "AI request failed")
      const reply =
        typeof data.choices?.[0]?.message?.content === "string"
          ? data.choices[0].message.content
          : typeof data.content === "string"
            ? data.content
            : JSON.stringify(data)
      setMessages([...next, { role: "assistant", content: reply }])
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI request failed")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <Card>
        <CardHeader>
          <CardTitle>AI chat</CardTitle>
          <CardDescription>Uses the API key set by the admin (BYOK).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex min-h-40 flex-col gap-2 overflow-y-auto rounded-lg border p-3">
            {messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">Ask something to start.</p>
            ) : (
              messages.map((m, i) => (
                <div key={i} className={"text-sm " + (m.role === "user" ? "text-right" : "text-left")}>
                  <span className={"inline-block rounded-lg px-2 py-1 " + (m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted")}>
                    {m.content}
                  </span>
                </div>
              ))
            )}
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex items-end gap-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask AI…"
              rows={1}
              className="min-h-9 flex-1 resize-none"
            />
            <Button onClick={() => void send()} disabled={busy || !draft.trim()}>
              {busy ? "…" : "Send"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
