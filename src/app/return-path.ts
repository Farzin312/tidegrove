import { useEffect, useState } from "react";

/** A browser keeps a fragment through the login redirect. The server never sees it. */
export function returnPath(next: string | null, fragment = "") {
  const path = next?.trim() || "/world";
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\p{Cc}]/u.test(path)) return "/world";
  try {
    const destination = new URL(path, "https://local.invalid");
    if (destination.origin !== "https://local.invalid" || destination.pathname.startsWith("//") ||
        /^\/(login|register)(\/|$)/.test(destination.pathname)) return "/world";
    if (destination.pathname === "/world" && !destination.hash && /^#starfall(?:\/[\w-]+)*$/.test(fragment)) {
      return path + fragment;
    }
    return path;
  } catch { return "/world"; }
}

export function useReturnPath(next: string | null) {
  const [fragment, setFragment] = useState("");
  useEffect(() => {
    const read = () => setFragment(window.location.hash);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return returnPath(next, fragment);
}
