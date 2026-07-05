"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { submitContactForm } from "@/features/contact/actions"
import { contactFormSchema, type ContactFormValues } from "@/features/contact/schema"

export function ContactForm({ onSuccess }: { onSuccess?: () => void }) {
  const [isPending, startTransition] = useTransition()
  const [startedAt] = useState(() => Date.now())

  const defaults = { name: "", email: "", subject: "", message: "", company: "", startedAt }

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: defaults,
  })

  function onSubmit(values: ContactFormValues) {
    startTransition(async () => {
      const result = await submitContactForm({ ...values, startedAt })
      if (result.success) {
        toast.success("Message sent — I'll get back to you soon.")
        form.reset(defaults)
        onSuccess?.()
      } else {
        toast.error(result.error ?? "Something went wrong. Please try again.")
      }
    })
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-1 flex-col gap-5"
      noValidate
    >
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
        {...form.register("company")}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field data-invalid={!!form.formState.errors.name}>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <Input id="name" {...form.register("name")} />
          <FieldError errors={[form.formState.errors.name]} />
        </Field>

        <Field data-invalid={!!form.formState.errors.email}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" type="email" {...form.register("email")} />
          <FieldError errors={[form.formState.errors.email]} />
        </Field>
      </div>

      <Field data-invalid={!!form.formState.errors.subject}>
        <FieldLabel htmlFor="subject">Subject</FieldLabel>
        <Input id="subject" {...form.register("subject")} />
        <FieldError errors={[form.formState.errors.subject]} />
      </Field>

      <Field data-invalid={!!form.formState.errors.message} className="flex-1">
        <FieldLabel htmlFor="message">Message</FieldLabel>
        <Textarea
          id="message"
          className="min-h-32 flex-1 resize-none"
          {...form.register("message")}
        />
        <FieldError errors={[form.formState.errors.message]} />
      </Field>

      <Button
        type="submit"
        size="lg"
        disabled={isPending}
        className="bg-gradient-brand mt-auto w-full gap-2 rounded-full text-white shadow-lg shadow-primary/25 transition-transform hover:scale-[1.02]"
      >
        {isPending ? <Spinner /> : <Send className="size-4" />}
        {isPending ? "Sending…" : "Send Message"}
      </Button>
    </form>
  )
}
