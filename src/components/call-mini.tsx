import { useEffect, useRef, useState } from "react"
import {
  MicIcon,
  MicOffIcon,
  MonitorIcon,
  PhoneOffIcon,
  RotateCcwIcon,
  VideoIcon,
  VideoOffIcon,
  XIcon,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function CallMiniWindow({
  username,
  onClose,
}: {
  username: string
  onClose: () => void
}) {
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [cameraIndex, setCameraIndex] = useState(0)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  async function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  async function startCamera(index = cameraIndex) {
    await stopStream()
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const vids = devices.filter((d) => d.kind === "videoinput")
      setCameras(vids)
      const constraints: MediaStreamConstraints = {
        video: vids.length ? { deviceId: { exact: vids[index % Math.max(vids.length, 1)]?.deviceId } } : true,
        audio: false,
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
    } catch {
      setCamOn(false)
    }
  }

  useEffect(() => {
    if (camOn) void startCamera(cameraIndex)
    else void stopStream()
    return () => {
      void stopStream()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camOn])

  async function switchCamera() {
    if (cameras.length < 2) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const vids = devices.filter((d) => d.kind === "videoinput")
        setCameras(vids)
        if (vids.length < 2) return
      } catch {
        return
      }
    }
    const next = (cameraIndex + 1) % Math.max(cameras.length, 1)
    setCameraIndex(next)
    if (camOn) await startCamera(next)
  }

  async function toggleShare() {
    if (sharing) {
      await stopStream()
      setSharing(false)
      if (camOn) await startCamera(cameraIndex)
      return
    }
    try {
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true })
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setSharing(true)
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        setSharing(false)
        void stopStream()
        if (camOn) void startCamera(cameraIndex)
      })
    } catch {
      setSharing(false)
    }
  }

  const initial = username.slice(0, 1).toUpperCase()

  return (
    <div className="fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 w-[min(20rem,calc(100vw-2rem))]">
      <Card className="shadow-lg">
        <CardHeader className="flex flex-row items-center justify-between gap-2 p-3">
          <div className="flex items-center gap-2">
            <Avatar className="size-8">
              <AvatarFallback>{initial}</AvatarFallback>
            </Avatar>
            <CardTitle className="text-sm">{username}</CardTitle>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <XIcon className="size-4" />
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 p-3">
          <div className="aspect-video w-full overflow-hidden rounded-md bg-muted">
            <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
            {!camOn && !sharing ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Camera off
              </div>
            ) : null}
          </div>
          <div className="flex items-center justify-between gap-1">
            <Button
              variant={micOn ? "secondary" : "destructive"}
              size="icon"
              onClick={() => setMicOn((v) => !v)}
              aria-label={micOn ? "Mute mic" : "Unmute mic"}
            >
              {micOn ? <MicIcon className="size-4" /> : <MicOffIcon className="size-4" />}
            </Button>
            <Button
              variant={camOn ? "secondary" : "outline"}
              size="icon"
              onClick={() => setCamOn((v) => !v)}
              aria-label={camOn ? "Turn camera off" : "Turn camera on"}
            >
              {camOn ? <VideoIcon className="size-4" /> : <VideoOffIcon className="size-4" />}
            </Button>
            <Button variant="outline" size="icon" onClick={() => void switchCamera()} aria-label="Switch camera">
              <RotateCcwIcon className="size-4" />
            </Button>
            <Button
              variant={sharing ? "secondary" : "outline"}
              size="icon"
              onClick={() => void toggleShare()}
              aria-label="Share screen"
            >
              <MonitorIcon className="size-4" />
            </Button>
            <Button variant="destructive" size="icon" onClick={onClose} aria-label="End call">
              <PhoneOffIcon className="size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}