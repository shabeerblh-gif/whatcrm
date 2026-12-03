import type { Metadata } from 'next'
import type { ReactNode } from 'react'

// Public privacy policy page, required by Meta to publish the WhatsApp app.
// Lives outside (dashboard), so middleware does not put it behind login.

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Privacy Policy for Upyard Rooftop Lounge WhatsApp communications.',
  robots: { index: true, follow: true },
}

const COMPANY = 'UPYARD VIBES RESTAURANTS MANAGEMENT L.L.C S.O.C'
const BRAND = 'Upyard Rooftop Lounge'
const EMAIL = 'shabeer@upyardvibes.ae'
const WHATSAPP = '+971 56 887 4423'
const ADDRESS =
  'Office 205, Hamad Mohammed Abdulrahman Al Bahar Building, Al Khabaisi, Deira, Dubai, United Arab Emirates'
const LAST_UPDATED = '4 December 2026'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed">{children}</div>
    </section>
  )
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-foreground">
      <h1 className="text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: {LAST_UPDATED}</p>

      <p className="mt-6 leading-relaxed">
        This Privacy Policy explains how {COMPANY}, trading as {BRAND} (&ldquo;we&rdquo;,
        &ldquo;us&rdquo;, &ldquo;our&rdquo;), collects, uses and protects personal data when you
        communicate with us on WhatsApp, including through our WhatsApp Business number{' '}
        {WHATSAPP}. We are licensed by the Dubai Department of Economy and Tourism under
        commercial license no. 1573369.
      </p>

      <Section title="1. Information we collect">
        <p>When you message us or agree to receive messages from us, we may collect:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Your WhatsApp phone number, profile name and WhatsApp user identifier.</li>
          <li>
            The content of messages you send us, including text, images, voice notes, documents
            and location you choose to share.
          </li>
          <li>
            Message metadata such as time sent and delivery and read status of messages we send
            you.
          </li>
          <li>
            Details you give us for bookings, events or enquiries, such as your name, date, party
            size and preferences.
          </li>
          <li>Your messaging preferences, including whether you opted in or out of promotions.</li>
        </ul>
      </Section>

      <Section title="2. How we use your information">
        <ul className="list-disc space-y-1 pl-6">
          <li>To reply to your enquiries and manage reservations and events.</li>
          <li>
            To send you service messages, such as booking confirmations, reminders and updates.
          </li>
          <li>
            To send you promotional messages about offers, events and news, only if you have
            agreed to receive them.
          </li>
          <li>To keep records of our conversations and improve our customer service.</li>
          <li>To comply with applicable laws and respond to lawful requests from authorities.</li>
        </ul>
        <p>We do not sell your personal data.</p>
      </Section>

      <Section title="3. Promotional messages and opting out">
        <p>
          We only send promotional WhatsApp messages to people who have agreed to receive them.
          You can stop promotional messages at any time by replying <strong>STOP</strong> to any
          of our messages, by blocking our number in WhatsApp, or by emailing us at {EMAIL}. We
          will still reply to messages you send us.
        </p>
      </Section>

      <Section title="4. Who we share information with">
        <p>We share personal data only with service providers that help us operate, namely:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <strong>Meta Platforms (WhatsApp)</strong>, which delivers messages through the
            WhatsApp Business Platform. Meta&rsquo;s handling of data is described in the WhatsApp
            Business terms and privacy policy.
          </li>
          <li>
            <strong>Hosting and database providers</strong> used by our customer messaging
            system, which store conversations and contact records on our behalf.
          </li>
        </ul>
        <p>
          These providers may process data outside the United Arab Emirates. We use providers
          that apply appropriate security measures. We may also disclose data where required by
          law.
        </p>
      </Section>

      <Section title="5. How long we keep information">
        <p>
          We keep conversations and contact records for as long as needed to serve you and for
          our legitimate business records, and in any case no longer than 24 months after your
          last interaction with us, unless a longer period is required by law. Opt-out records
          are kept so that we continue to respect your choice.
        </p>
      </Section>

      <Section title="6. Security">
        <p>
          We use reasonable technical and organisational measures to protect personal data,
          including access controls and encryption of stored credentials. No system is
          completely secure, but we work to protect your information against unauthorised
          access, loss or misuse.
        </p>
      </Section>

      <Section title="7. Your rights">
        <p>
          Subject to applicable law, including the UAE Federal Decree-Law No. 45 of 2021 on the
          Protection of Personal Data, you may ask us to:
        </p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Access the personal data we hold about you.</li>
          <li>Correct inaccurate data.</li>
          <li>Delete your data.</li>
          <li>Stop or restrict processing, including stopping promotional messages.</li>
        </ul>
      </Section>

      <Section title="8. Deleting your data">
        <p>
          To request deletion of your data, send <strong>DELETE MY DATA</strong> to us on
          WhatsApp at {WHATSAPP} or email {EMAIL} from or quoting the phone number concerned. We
          will confirm and complete the request within 30 days, except for information we must
          keep by law.
        </p>
      </Section>

      <Section title="9. Children">
        <p>
          Our services are intended for adults. We do not knowingly collect personal data from
          anyone under 18. If you believe a minor has contacted us, please let us know and we
          will delete their data.
        </p>
      </Section>

      <Section title="10. Changes to this policy">
        <p>
          We may update this policy from time to time. The latest version will always be on this
          page with the date it was last updated.
        </p>
      </Section>

      <Section title="11. Contact us">
        <p>
          {COMPANY}
          <br />
          {ADDRESS}
          <br />
          Email: {EMAIL}
          <br />
          WhatsApp: {WHATSAPP}
        </p>
      </Section>
    </main>
  )
}
