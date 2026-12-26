import { useEffect, useRef, useState } from "react"
import { MicIcon, PhoneIcon, PhoneOffIcon } from "lucide-react"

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
import {
  startVoiceCall,
  type BellState,
  type VoiceCallSession,
} from "@/lib/bell"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

type CallPhase = "idle" | "active"

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

const FRAME_SAMPLES = 320 // 20 ms of 16-bit mono audio at 8 kHz (test frames)

export function VoiceCall({
  state,
  contactUsername,
  onStart,
}: {
  state: BellState
  contactUsername?: string
  onStart?: (username: string) => void
}) {
  const contact =
    (contactUsername ? state.contacts.find((c) => c.username === contactUsername) : undefined) ??
    state.contacts[0]
  const contactName = contact?.username ?? "your contact"
  const contactInitial = contactName.slice(0, 1).toUpperCase()
  const [phase, setPhase] = useState<CallPhase>("idle")
  const [mode, setMode] = useState<"microphone" | "simulated">("simulated")
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState("")
  const cleanupRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    return () => {
      cleanupRef.current?.()
      cleanupRef.current = null
    }
  }, [])

  async function start() {
    setError("")
    setSeconds(0)

    let call: VoiceCallSession
    try {
      call = startVoiceCall(state)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Call failed to start.")
      return
    }

    setPhase("active")
    if (onStart && contact) onStart(contact.username)

    const stats = { frames: 0 }
    const clock = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    let cleanupAudio: () => void = () => {}
    let simTimer: number | undefined
    let stopped = false

    /** My side seals one frame, Bob's side opens it. Returns Bob's audio. */
    function roundTrip(pcm: Uint8Array): Uint8Array | null {
      try {
        const sealed = call.caller.seal(pcm)
        const opened = call.callee.open(sealed.seq, sealed.data)
        stats.frames += 1
        return opened
      } catch {
        return null
      }
    }

    // Ask for the microphone, but do not wait forever. If no answer comes in
    // 1.5 s (no device, blocked prompt), use generated test frames instead.
    const micRequest = navigator.mediaDevices?.getUserMedia
      ? navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null)
      : Promise.resolve(null)
    const micTimeout = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500))
    const stream = await Promise.race([micRequest, micTimeout])

    let usedMicrophone = false
    if (stream && !stopped) {
      try {
        const ctx = new AudioContext()
        const source = ctx.createMediaStreamSource(stream)
        const processor = ctx.createScriptProcessor(4096, 1, 1)
        const mute = ctx.createGain()
        mute.gain.value = 0 // the mic must not play straight out; only the sealed round trip plays
        source.connect(processor)
        processor.connect(mute)
        mute.connect(ctx.destination)

        const sampleRate = ctx.sampleRate
        let playAt = ctx.currentTime + 0.08

        processor.onaudioprocess = (event) => {
          const input = event.inputBuffer.getChannelData(0)
          const pcm = new Uint8Array(input.length * 2)
          const pcmView = new DataView(pcm.buffer)
          for (let i = 0; i < input.length; i++) {
            const sample = Math.max(-1, Math.min(1, input[i]))
            pcmView.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
          }
          const opened = roundTrip(pcm)
          if (!opened) return

          // Bob's device opens the frame. Play it back so you can hear the encrypted loop.
          const samples = new Float32Array(opened.length / 2)
          const outView = new DataView(opened.buffer, opened.byteOffset, opened.byteLength)
          for (let i = 0; i < samples.length; i++) {
            samples[i] = outView.getInt16(i * 2, true) / 0x8000
          }
          const buffer = ctx.createBuffer(1, samples.length, sampleRate)
          buffer.copyToChannel(samples, 0)
          const node = ctx.createBufferSource()
          node.buffer = buffer
          node.connect(ctx.destination)
          playAt = Math.max(playAt, ctx.currentTime + 0.02)
          node.start(playAt)
          playAt += buffer.duration
        }

        setMode("microphone")
        usedMicrophone = true
        cleanupAudio = () => {
          processor.onaudioprocess = null
          source.disconnect()
          processor.disconnect()
          mute.disconnect()
          stream.getTracks().forEach((track) => track.stop())
          void ctx.close()
        }
      } catch {
        stream.getTracks().forEach((track) => track.stop())
      }
    }

    if (!usedMicrophone) {
      // No microphone (or permission denied or too slow): send test frames.
      // A late permission grant is stopped at once.
      void micRequest.then((late) => late?.getTracks().forEach((track) => track.stop()))
      setMode("simulated")
      simTimer = window.setInterval(() => {
        const pcm = new Uint8Array(FRAME_SAMPLES)
        const view = new DataView(pcm.buffer)
        const startSample = stats.frames * FRAME_SAMPLES
        for (let i = 0; i < FRAME_SAMPLES / 2; i++) {
          const value = Math.round(Math.sin((startSample + i) / 14) * 5000)
          view.setInt16(i * 2, value, true)
        }
        roundTrip(pcm)
      }, 60)
    }

    cleanupRef.current = () => {
      stopped = true
      window.clearInterval(clock)
      if (simTimer !== undefined) window.clearInterval(simTimer)
      cleanupAudio()
    }
  }

  function stop() {
    cleanupRef.current?.()
    cleanupRef.current = null
    setPhase("idle")
  }

  return (
    <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PhoneIcon className="size-4 text-muted-foreground" />
            Voice call with {contactName}
          </CardTitle>
          <CardDescription>Start the call.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-3">
            <Avatar className="size-10">
              <AvatarFallback>{contactInitial}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium">{contactName}</span>
              <span className="text-xs text-muted-foreground">
                {phase === "active"
                  ? mode === "microphone"
                    ? "Connected · microphone loopback"
                    : "Connected · test frames (microphone not available)"
                  : "Ready to call · demo contact"}
              </span>
            </div>
            {phase === "active" ? (
              <Badge variant="secondary" className="font-mono">
                {formatDuration(seconds)}
              </Badge>
            ) : null}
          </div>

          {phase === "active" ? (
            <>
              <Separator />

              <div className="flex items-center gap-2">
                <Button variant="destructive" onClick={stop}>
                  <PhoneOffIcon data-icon="inline-start" />
                  End call
                </Button>
                <span className="text-xs text-muted-foreground">
                  {mode === "microphone"
                    ? "Speak: you hear your own voice after the sealed round trip."
                    : "Allow the microphone and start again to hear the sealed loop."}
                </span>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <Button size="lg" className="self-start" onClick={() => void start()}>
                <MicIcon data-icon="inline-start" />
                Start encrypted call with {contactName}
              </Button>
              {error ? <p className="text-sm text-destructive">{error}</p> : null}
              <p className="text-xs text-muted-foreground">
                Not yet: real network calling (ICE, NAT traversal, peer-to-peer audio). That comes
                with Phase 5 and Phase 6. The Relay already accepts the call offer and answer.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
