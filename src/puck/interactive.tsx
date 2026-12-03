"use client";

import { LayoutGroup, motion } from "motion/react";
import { useMemo, useState, type FormEvent } from "react";
import { MaskedPhoneInput } from "@/components/masked-phone-input";
import { isExternalHref, resolveActionHref, whatsappHref } from "@/lib/action-href";
import { Media, usePage } from "@/puck/theme";
import type { PropsOf } from "@/puck/schema";
import { cn } from "@/lib/cn";

export function GalleryBoard({ variant, images, blockId = "" }: { variant: PropsOf<"Gallery">["variant"]; images: PropsOf<"Gallery">["images"]; blockId?: string }) {
  const [tag, setTag] = useState("Tudo");
  const tags = useMemo(() => ["Tudo", ...new Set(images.map((image) => image.tag).filter(Boolean))], [images]);
  const indexed = images.map((image, index) => ({ image, index }));
  const visible = tag === "Tudo" ? indexed : indexed.filter((item) => item.image.tag === tag);
  return (
    <>
      {variant === "grid" ? null : (
        <div className="mb-6 flex flex-wrap gap-2">
          {tags.map((item) => (
            <button key={item} type="button" className={cn("rounded-full border px-3 py-1 text-xs uppercase tracking-[0.14em]", item === tag ? "bg-[var(--color-foreground)] text-[var(--color-background)]" : "border-[var(--color-border)]")} onClick={() => setTag(item)}>
              {item}
            </button>
          ))}
        </div>
      )}
      <LayoutGroup>
        <div
          className={cn(
            variant === "track" && "gallery-track flex gap-4 overflow-x-auto pb-2",
            variant === "filmstrip" && "flex gap-4 overflow-x-auto",
            variant === "feature" && "grid gap-4 md:grid-cols-2",
            variant !== "track" && variant !== "filmstrip" && variant !== "feature" && "columns-2 gap-4 md:columns-3",
          )}
        >
          {visible.map(({ image, index }) => (
            <motion.figure
              layout
              key={image.caption + image.tag}
              className={cn(
                "mb-4",
                variant === "filmstrip" && "min-w-64",
                variant === "track" && "w-[72%] shrink-0 snap-start md:w-[42%]",
              )}
            >
              <Media image={image.image} blockId={blockId} path={`images[${index}].image`} fit="contain" aspect="square" className="!min-h-0" />
              <figcaption className="mt-2 text-xs uppercase tracking-[0.14em]">{image.caption}</figcaption>
            </motion.figure>
          ))}
        </div>
      </LayoutGroup>
    </>
  );
}

export function FaqList({ variant, items }: { variant: PropsOf<"Faq">["variant"]; items: PropsOf<"Faq">["items"] }) {
  const [open, setOpen] = useState(0);
  const rows = items.map((item, index) => (
    <div key={`faq-${index}`} className="border-b border-[var(--color-border)]">
      <button type="button" className="flex w-full items-center justify-between py-4 text-left text-lg" onClick={() => setOpen(index)}>
        {item.question}
        <span>{open === index ? "–" : "+"}</span>
      </button>
      {variant === "plain" || open === index ? <motion.p layout className="pb-4 text-sm leading-6">{item.answer}</motion.p> : null}
    </div>
  ));
  if (variant === "two-column") {
    return (
      <div className="grid gap-8 md:grid-cols-2">
        {items.map((item, index) => (
          <article key={`faq-${index}`}>
            <h3 className="text-xl">{item.question}</h3>
            <p className="mt-2 text-sm leading-6">{item.answer}</p>
          </article>
        ))}
      </div>
    );
  }
  const list = <div>{rows}</div>;
  if (variant === "bordered") return <div className="border border-[var(--color-foreground)] p-4 md:p-8">{list}</div>;
  return list;
}

export function ContactForm({ submitLabel }: { submitLabel: string }) {
  const page = usePage();
  const [status, setStatus] = useState("");
  const [phone, setPhone] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (page.editing) {
      setStatus("O envio vale na página publicada.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const token = (window as Window & { turnstile?: { getResponse: () => string } }).turnstile?.getResponse?.() || String(form.get("cf-turnstile-response") || "");
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: page.settings.slug,
        name: form.get("name"),
        email: form.get("email"),
        phone,
        message: form.get("message"),
        company: form.get("company"),
        token,
      }),
    });
    setStatus(response.ok ? "Mensagem recebida." : "Não foi possível enviar agora.");
    if (response.ok) {
      event.currentTarget.reset();
      setPhone("");
    }
  }
  return (
    <form id="contato" className="grid gap-3" onSubmit={onSubmit}>
      <input className="border border-[var(--color-border)] bg-transparent px-3 py-3" name="name" placeholder="Nome" required />
      <input className="border border-[var(--color-border)] bg-transparent px-3 py-3" name="email" type="email" placeholder="E-mail" required />
      <MaskedPhoneInput
        className="border border-[var(--color-border)] bg-transparent px-3 py-3"
        name="phone"
        value={phone}
        onChange={setPhone}
        placeholder="(11) 99999-0000"
      />
      <textarea className="min-h-32 border border-[var(--color-border)] bg-transparent px-3 py-3" name="message" placeholder="Mensagem" required />
      <input className="hidden" name="company" tabIndex={-1} autoComplete="off" />
      {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ? <div className="cf-turnstile" data-sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} /> : null}
      <button className="bg-[var(--color-primary)] px-4 py-3 text-[var(--color-background)]" type="submit">{submitLabel}</button>
      {status ? <p className="text-sm">{status}</p> : null}
    </form>
  );
}

export function BeforeAfterBoard(props: Pick<PropsOf<"BeforeAfter">, "variant" | "before" | "after" | "beforeLabel" | "afterLabel"> & { blockId?: string }) {
  const [value, setValue] = useState(50);
  const pair = (
    <div className="grid gap-4 md:grid-cols-2">
      <figure><Media image={props.before} blockId={props.blockId} path="before" fit="contain" aspect="square" className="!min-h-0" /><figcaption className="mt-2 text-xs uppercase tracking-[0.14em]">{props.beforeLabel}</figcaption></figure>
      <figure><Media image={props.after} blockId={props.blockId} path="after" fit="contain" aspect="square" className="!min-h-0" /><figcaption className="mt-2 text-xs uppercase tracking-[0.14em]">{props.afterLabel}</figcaption></figure>
    </div>
  );
  const slider = (
    <div className="relative min-h-80 overflow-hidden">
      <Media image={props.after} blockId={props.blockId} path="after" className="absolute inset-0 min-h-80" />
      <div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${value}%` }}>
        <Media image={props.before} blockId={props.blockId} path="before" className="min-h-80 w-screen max-w-none" />
      </div>
      <input className="absolute inset-x-6 bottom-4" type="range" min={0} max={100} value={value} onChange={(event) => setValue(Number(event.target.value))} aria-label="Comparar antes e depois" />
    </div>
  );
  if (props.variant === "slider") return slider;
  if (props.variant === "stacked") return <div className="space-y-4">{pair}</div>;
  if (props.variant === "caption") return <div><p className="mb-4 max-w-xl">{props.beforeLabel} / {props.afterLabel}</p>{pair}</div>;
  return pair;
}

export function WhatsAppAnchor({ label, phone, message }: { label: string; phone: string; message: string }) {
  const page = usePage();
  const resolvedPhone = phone || page.settings.whatsapp.phone;
  const resolvedMessage = message || page.settings.whatsapp.message;
  const href = resolveActionHref(resolvedPhone ? whatsappHref(resolvedPhone, resolvedMessage) : "", {
    phone: resolvedPhone,
    message: resolvedMessage,
  });
  const external = isExternalHref(href);
  return (
    <a
      className="inline-flex rounded-full bg-[#143328] px-5 py-3 text-sm text-[#f4f1ea]"
      href={href === "#" ? "#contato" : href}
      target={external && !page.editing ? "_blank" : undefined}
      rel={external && !page.editing ? "noreferrer" : undefined}
      onClick={(event) => {
        if (page.editing) event.preventDefault();
      }}
    >
      {label || "WhatsApp"}
    </a>
  );
}
