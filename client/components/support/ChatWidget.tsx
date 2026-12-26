"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { SmartCaptcha } from "./SmartCaptcha";
import {
  fetchSupportConfig,
  fetchThread,
  loadStoredThread,
  openThread,
  sendMessage,
  storeThread,
  SupportCaptchaRejected,
  SupportRateLimited,
  threadFromUrl,
  type SupportConfig,
  type StoredThread,
  type SupportMessage,
  type SupportThread,
} from "@/lib/support/chat";

/** While the panel is open the visitor is waiting; closed, once a minute is plenty. */
const POLL_OPEN_MS = 6000;
const POLL_IDLE_MS = 60000;

export function ChatWidget() {
  const { t, locale } = useI18n();

  const [open, setOpen] = useState(false);
  const [stored, setStored] = useState<StoredThread | null>(null);
  const [thread, setThread] = useState<SupportThread | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [unread, setUnread] = useState(false);
  const [draft, setDraft] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<SupportConfig | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);

  const seenRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // An answer letter links back with ?chat=…&key=…; that thread wins over
  // whatever this browser had stored (the buyer may be on a second device).
  useEffect(() => {
    const fromUrl = threadFromUrl();
    if (fromUrl) {
      storeThread(fromUrl);
      setStored(fromUrl);
      setOpen(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("chat");
      url.searchParams.delete("key");
      window.history.replaceState({}, "", url.toString());
      return;
    }
    setStored(loadStoredThread());
  }, []);

  // Only a new thread can be challenged, so the config is fetched the first
  // time the panel opens without one.
  useEffect(() => {
    if (!open || stored || config) return;
    let cancelled = false;
    void fetchSupportConfig().then((loaded) => {
      if (!cancelled) setConfig(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [open, stored, config]);

  const refresh = useCallback(async () => {
    if (!stored) return;
    try {
      const data = await fetchThread(stored);
      if (!data) {
        storeThread(null);
        setStored(null);
        setThread(null);
        setMessages([]);
        return;
      }
      setThread(data.thread);
      setMessages(data.messages);
      const last = data.messages[data.messages.length - 1];
      if (last && last.author === "seller" && seenRef.current !== last.id) {
        if (!open) setUnread(true);
        else seenRef.current = last.id;
      }
    } catch {
      // A failed poll is not worth an error in the buyer's face: the next one
      // is seconds away.
    }
  }, [stored, open]);

  useEffect(() => {
    if (!stored) return;
    void refresh();
    const interval = setInterval(refresh, open ? POLL_OPEN_MS : POLL_IDLE_MS);
    return () => clearInterval(interval);
  }, [stored, open, refresh]);

  useEffect(() => {
    if (!open) return;
    setUnread(false);
    const last = messages[messages.length - 1];
    if (last) seenRef.current = last.id;
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [open, messages]);

  // Only the first message of a new thread is challenged; later ones are held
  // by the thread key.
  const needsCaptcha = Boolean(
    !stored && config?.captcha.enabled && config.captcha.site_key
  );

  const submit = async () => {
    const message = draft.trim();
    if (!message || busy) return;

    if (needsCaptcha && !captchaToken) {
      setError(t("support.captchaRequired"));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (stored) {
        const sent = await sendMessage(stored, message);
        setMessages((current) => [...current, sent]);
      } else {
        const created = await openThread({
          message,
          email: email.trim() || undefined,
          name: name.trim() || undefined,
          locale,
          captchaToken,
        });
        const next = { id: created.thread.id, key: created.key };
        storeThread(next);
        setStored(next);
        setThread(created.thread);
        setMessages(created.messages);
        setCaptchaToken(null);
      }
      setDraft("");
    } catch (err) {
      if (err instanceof SupportRateLimited) setError(t("support.errorTooMany"));
      else if (err instanceof SupportCaptchaRejected) setError(t("support.errorCaptcha"));
      else setError(t("support.errorSend"));
      // A captcha token is spent by the attempt that failed.
      setCaptchaToken(null);
      setCaptchaReset((value) => value + 1);
    } finally {
      setBusy(false);
    }
  };

  const startNew = () => {
    storeThread(null);
    setStored(null);
    setThread(null);
    setMessages([]);
    setDraft("");
    setCaptchaToken(null);
    setCaptchaReset((value) => value + 1);
  };

  const closed = thread?.status === "closed";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={t("support.launcher")}
        data-support-launcher=""
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] px-5 py-3 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-bone-2)] shadow-lg transition hover:text-white"
      >
        {t("support.launcher")}
        {unread ? (
          <span
            aria-hidden
            className="h-2 w-2 rounded-full bg-[color:var(--color-brass)]"
          />
        ) : null}
      </button>

      {open ? (
        <section
          aria-label={t("support.title")}
          className="fixed bottom-20 right-5 z-50 flex max-h-[70vh] w-[min(92vw,380px)] flex-col overflow-hidden rounded-lg border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] shadow-2xl"
        >
          <header className="flex items-center justify-between border-b border-[color:var(--color-ink-3)] px-4 py-3">
            <h2 className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-bone-2)]">
              {t("support.title")}
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("support.close")}
              className="font-[family-name:var(--font-mono)] text-[15px] text-[color:var(--color-mute)] hover:text-white"
            >
              ✕
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-4 py-3">
            {!messages.length ? (
              <p className="font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-mute)]">
                {t("support.intro")}
              </p>
            ) : null}

            <ul className="flex flex-col gap-3">
              {messages.map((message) => (
                <li
                  key={message.id}
                  className={
                    message.author === "visitor"
                      ? "self-end max-w-[85%] rounded-lg bg-[color:var(--color-ink-3)] px-3 py-2"
                      : "self-start max-w-[85%] rounded-lg border border-[color:var(--color-ink-3)] px-3 py-2"
                  }
                >
                  <p className="whitespace-pre-wrap font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)]">
                    {message.body}
                  </p>
                  <p className="mt-1 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
                    {message.author === "visitor"
                      ? t("support.you")
                      : t("support.seller")}
                  </p>
                </li>
              ))}
            </ul>

            {messages.length && messages[messages.length - 1].author === "visitor" ? (
              <p className="mt-3 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
                {t("support.waiting")}
              </p>
            ) : null}

            <div ref={bottomRef} />
          </div>

          <div className="border-t border-[color:var(--color-ink-3)] px-4 py-3">
            {closed ? (
              <div className="flex flex-col gap-2">
                <p className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-mute)]">
                  {t("support.closed")}
                </p>
                <button
                  type="button"
                  onClick={startNew}
                  className="self-start font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-bone-2)] underline"
                >
                  {t("support.newThread")}
                </button>
              </div>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit();
                }}
                className="flex flex-col gap-2"
              >
                {!stored ? (
                  <>
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder={t("support.emailPlaceholder")}
                      className="rounded border border-[color:var(--color-ink-3)] bg-transparent px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)] outline-none focus:border-[color:var(--color-bone-2)]"
                    />
                    <input
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder={t("support.namePlaceholder")}
                      className="rounded border border-[color:var(--color-ink-3)] bg-transparent px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)] outline-none focus:border-[color:var(--color-bone-2)]"
                    />
                    <p className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.18em] text-[color:var(--color-mute)]">
                      {t("support.emailHint")}
                    </p>
                  </>
                ) : null}

                {needsCaptcha ? (
                  <SmartCaptcha
                    siteKey={config!.captcha.site_key!}
                    locale={locale}
                    resetSignal={captchaReset}
                    onToken={setCaptchaToken}
                  />
                ) : null}

                <textarea
                  rows={3}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                      event.preventDefault();
                      void submit();
                    }
                  }}
                  placeholder={t("support.messagePlaceholder")}
                  className="resize-none rounded border border-[color:var(--color-ink-3)] bg-transparent px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)] outline-none focus:border-[color:var(--color-bone-2)]"
                />

                {error ? (
                  <p className="font-[family-name:var(--font-body)] text-[15px] text-[color:var(--color-bone-2)]">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={busy || !draft.trim() || (needsCaptcha && !captchaToken)}
                  className="self-end rounded-full border border-[color:var(--color-ink-3)] px-5 py-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-bone-2)] transition hover:text-white disabled:opacity-40"
                >
                  {busy ? t("support.sending") : t("support.send")}
                </button>
              </form>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}
