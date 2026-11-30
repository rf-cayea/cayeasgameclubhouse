# Clubhouse support delivery

The support form is `/support` in the website and installed PWA. It requires the verified email of the signed-in Clubhouse account. It saves private support tickets before attempting email. Requests and delivery receipts can be revisited in the form's recent-request list.

Email delivery is configured in Sites with the confirmed inbox `cayeas.game.clubhouse@gmail.com`, active Brevo template 2, verified sender `r.cayea27@gmail.com`, and a secret restricted transactional-email API key. The key expires November 24, 2027, or after 90 days of inactivity; replace it securely before expiry.

Brevo template **2**, **Clubhouse · Support request received**, has been saved and activated in the Clubhouse Brevo account. Sites is configured with that ID and the existing sender `r.cayea27@gmail.com`. Brevo currently indicates this sender domain is not authenticated and will substitute its sending domain. The recipient was confirmed by the owner and the key is stored only as a secret runtime variable.

| Variable | Value |
| --- | --- |
| `BREVO_API_KEY` | Secret API key from the authorized Brevo account. |
| `SUPPORT_FROM_EMAIL` | Sender address already verified in Brevo. It is not the visitor's address. |
| `SUPPORT_INBOX_EMAIL` | `cayeas.game.clubhouse@gmail.com`, confirmed by the owner. |
| `BREVO_SUPPORT_TEMPLATE_ID` | Optional numeric ID of the imported/provisioned acknowledgement template. Inline HTML is available when this ID is omitted. |

Keep keys in the runtime environment, not source files, browser code, chat or logs. The internal support email sets Reply-To to the verified member email. The acknowledgement is addressed only to that member, with Reply-To set to the support inbox. It contains the reference and chosen subject, not the original private report body. No test messages have been sent.

`emails/clubhouse-support-received.html` is ready for Brevo's HTML template editor. The template variables are `params.TICKET_REFERENCE` and `params.SUPPORT_SUBJECT`. The requested wording promises contact today or within 2–3 business days, excluding weekends and holidays.

Alternatively run `node scripts/provision-support-template.mjs` and supply the authorized API key, verified sender and confirmed inbox as a single JSON object through its hidden stdin prompt. The script checks for an existing named template before creating one and prints only the template ID. Store that ID in `BREVO_SUPPORT_TEMPLATE_ID` and publish the updated runtime configuration.

Submission never trusts a supplied email address over the authenticated account email. The selected subjects are Report a user, Errors or bugs, Feedback on something, Account errors, and Business related. Account/privacy help remains available to signed-in members even while terms review is pending. Messages must contain 10–500 characters; the form displays a live counter and the server enforces the same limit. No attachments are accepted.

The D1 mail outbox leases each delivery and uses a stable Brevo idempotency key for retries. A receipt is sent only after the inbox email has been accepted by Brevo. A provider-accepted send is not a guarantee that a mailbox has delivered it. The support receipt states pending, retry or sent status accurately. Opening/checking a saved request retries due pending email, once delivery is configured. Review delivery after outages; requests are not discarded on provider failures.
