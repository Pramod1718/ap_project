"use client";

import { useState, type FormEvent } from "react";
import { trackPocketMartEvent } from "@/lib/analytics";

type ContactFormProps = {
  contactEmail: string | null;
};

export default function ContactForm({ contactEmail }: ContactFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");

    if (!contactEmail) {
      setFeedback("The PocketMart business email has not been configured yet.");
      return;
    }

    const subject = encodeURIComponent("PocketMart website enquiry");
    const body = encodeURIComponent(
      `Name: ${name.trim()}\nReply email: ${email.trim()}\n\n${message.trim()}`,
    );

    window.location.href = `mailto:${contactEmail}?subject=${subject}&body=${body}`;
    trackPocketMartEvent("contact_email_draft");
    setFeedback(
      "Your email app should open with a drafted message. Please review and send it there.",
    );
  }

  return (
    <form className="pm-contact-form" onSubmit={handleSubmit}>
      <label htmlFor="contact-name">
        Your name <span aria-hidden="true">*</span>
        <input
          id="contact-name"
          name="name"
          autoComplete="name"
          placeholder="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
      </label>

      <label htmlFor="contact-email">
        Email address <span aria-hidden="true">*</span>
        <input
          id="contact-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>

      <label htmlFor="contact-message">
        How can we help? <span aria-hidden="true">*</span>
        <textarea
          id="contact-message"
          name="message"
          placeholder="Tell us what you need help with"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          required
        />
      </label>
      <p className="pm-field-help">
        Please do not include passwords, payment credentials or other sensitive
        information.
      </p>

      {!contactEmail && (
        <p className="pm-contact-note" role="status">
          The contact form is ready, but PocketMart&apos;s business email must be
          added by the site owner before messages can be addressed.
        </p>
      )}
      {feedback && <p role="status">{feedback}</p>}

      <button type="submit" disabled={!contactEmail}>
        Prepare email
      </button>
    </form>
  );
}
