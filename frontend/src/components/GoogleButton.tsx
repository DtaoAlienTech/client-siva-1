"use client";

import { useEffect, useRef } from "react";
import { usePublicConfig } from "./PublicConfig";

type Props = { onCredential: (credential: string) => void };

// Google Identity Services "Sign in with Google" button. Renders nothing until
// GOOGLE_CLIENT_ID is configured.
export default function GoogleButton({ onCredential }: Props) {
  const { googleClientId } = usePublicConfig();
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;

  useEffect(() => {
    if (!googleClientId || !box.current) return;
    const init = () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const g = (window as any).google?.accounts?.id;
      if (!g || !box.current) return;
      g.initialize({ client_id: googleClientId, callback: (r: { credential: string }) => cb.current(r.credential) });
      g.renderButton(box.current, { theme: "outline", size: "large", width: 320, text: "continue_with", shape: "rectangular" });
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).google?.accounts?.id) { init(); return; }
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = init;
    document.head.appendChild(s);
  }, [googleClientId]);

  if (!googleClientId) return null;
  return <div ref={box} style={{ display: "flex", justifyContent: "center", minHeight: 44 }} />;
}
