import { Link } from 'react-router-dom'
import { LEGAL_UPDATED, SUPPORT_EMAIL } from '../lib/site'

function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <Link to="/" className="text-sm text-muted underline hover:text-fg">
        Home
      </Link>
      <h1 className="mt-4 text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted">Last updated {LEGAL_UPDATED}</p>
      <div className="legal mt-8 space-y-4 text-sm leading-relaxed text-fg/90">{children}</div>
    </div>
  )
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="!mt-8 text-lg font-semibold text-fg">{children}</h2>
}

function Contact() {
  return SUPPORT_EMAIL ? (
    <>
      email us at{' '}
      <a href={`mailto:${SUPPORT_EMAIL}`} className="text-pink-300 underline">
        {SUPPORT_EMAIL}
      </a>
    </>
  ) : (
    <>use the Report button in the app and an admin will see it</>
  )
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        Queer Club is a members-only community for queer people to find friends, dates and
        connections. This policy explains what we collect, who can see it, and the control you
        have. We keep it short and plain on purpose.
      </p>

      <H>What we collect</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Account details:</strong> your email address and password (or your Google
          account's name and email if you sign in with Google).
        </li>
        <li>
          <strong>Profile details you choose to add:</strong> name, age, height, relationship
          status, gender identity, who you're interested in, country, city, neighborhood,
          occupation, languages, social handle, interests, a bio, up to five photos and a video.
          Your location is whatever you type. We never use GPS.
        </li>
        <li>
          <strong>Activity in the club:</strong> messages you send and receive, favorites,
          members you block, and reports you file.
        </li>
      </ul>

      <H>Sensitive information</H>
      <p>
        Your gender identity and who you're interested in can reveal your sexual orientation, which
        many laws treat as sensitive. Both are optional. By adding them you agree that we may use
        them to run the club, which means deciding who can see your profile and who you see. You can
        edit or remove them any time on My profile.
      </p>

      <H>Who can see it</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Other members:</strong> only approved members can see profiles. A profile is shown
          only to members whose identity matches who you said you're interested in (or to everyone,
          if you chose that). Blocked members can't see you.
        </li>
        <li>
          <strong>The public:</strong> visitors who aren't signed in see only how many members there
          are and which cities they're in. No profiles.
        </li>
        <li>
          <strong>Administrators:</strong> admins can see profiles and the email address of people
          waiting for approval, so they can review sign-ups and reports.
        </li>
        <li>
          <strong>Messages</strong> are visible to the two people in the conversation. They aren't
          end-to-end encrypted, and we don't read them. The exception is if a member includes
          messages in a report, in which case admins see those messages.
        </li>
        <li>
          <strong>Photos and videos</strong> are stored at web addresses that aren't listed anywhere
          but aren't password-protected, so anyone who has an exact link can open it. Only share
          what you're comfortable with.
        </li>
      </ul>

      <H>Who we share it with</H>
      <p>
        We don't sell your data, run ads, or use tracking or analytics. We rely on a few services to
        operate:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Supabase, for our database, sign-in and file storage.</li>
        <li>Vercel, for hosting the website.</li>
        <li>Google, only if you choose "Continue with Google". Pages also load fonts from Google Fonts, which can see your IP address.</li>
        <li>Placeholder images (when a member has no photo) come from placehold.co.</li>
      </ul>
      <p>
        These providers may process data in other countries. We may also disclose information if the
        law requires it or to protect someone's safety.
      </p>

      <H>Cookies and local storage</H>
      <p>
        We store a sign-in token in your browser so you stay logged in, plus your own preferences.
        That's essential to the service. There are no advertising or tracking cookies.
      </p>

      <H>How long we keep it, and deleting your account</H>
      <p>
        We keep your information while you have an account. You can permanently delete your account
        any time from My profile. That removes your profile, photos, video, messages (including the
        copies the other person sees), favorites, blocks and reports about you. Our hosting
        providers' backups may keep copies for a limited time before they expire. If we decline or
        remove you, your profile stays hidden, and you can still delete your account.
      </p>

      <H>Your rights</H>
      <p>
        You can see and correct your information on My profile and delete it as described above.
        Depending on where you live (for example the EU, UK or Quebec) you may also have the right to
        ask for a copy of your data, object to how it's used, or complain to your data protection
        authority. To ask, {' '}
        <Contact />.
      </p>

      <H>Age</H>
      <p>
        Queer Club is for adults aged 18 and over. We don't knowingly collect information from anyone
        younger. If you think someone under 18 is using the club, report them and we'll remove the
        account.
      </p>

      <H>Changes and contact</H>
      <p>
        If we change this policy in a meaningful way we'll update the date above and tell members in
        the app. Questions? <Contact />.
      </p>
    </LegalPage>
  )
}

export function Terms() {
  return (
    <LegalPage title="Terms & Community Guidelines">
      <p>
        By creating an account or using Queer Club you agree to these terms. If you don't agree,
        please don't use it.
      </p>

      <H>Who can join</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>You must be 18 or older.</li>
        <li>New members are reviewed and approved by an admin. We can decline or remove anyone at our discretion.</li>
        <li>Be yourself: one account per person, with your real name or the name you go by and photos of you.</li>
        <li>You're responsible for your account and for keeping your password safe.</li>
      </ul>

      <H>Community guidelines</H>
      <p>The club only works if people feel safe. There is no tolerance for:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Harassment, threats, hate speech, or discrimination of any kind.</li>
        <li>Sexually explicit photos or messages sent to someone who hasn't asked for them.</li>
        <li>Fake profiles, impersonation, catfishing, scams, spam, or selling things.</li>
        <li>Sharing someone's private information or photos without their consent.</li>
        <li>Anything illegal, or anything involving minors.</li>
        <li>Pressuring someone who has said no, or contacting someone who has blocked you through another account.</li>
      </ul>
      <p>
        Breaking these rules can get you removed immediately and without warning. Where required, we
        may report illegal conduct to the authorities.
      </p>

      <H>Reporting and blocking</H>
      <p>
        Every profile and conversation has Report and Block. Blocking is instant and private.
        Reports go to the club's admins, who review them and can remove members. Objectionable
        content and abusive members are removed as quickly as we can. If you're in danger, contact
        local emergency services first.
      </p>

      <H>Your content</H>
      <p>
        You own what you post. You give us permission to store it and show it to other members as
        the club is designed to work, for as long as your account exists. Only post things you have
        the right to share. You can delete your content, or your whole account, whenever you like.
      </p>

      <H>Meeting people safely</H>
      <p>
        We approve members but we can't verify everyone, and we don't run background checks. Use
        good judgment: meet in public places, tell a friend where you're going, and don't send money
        to someone you haven't met. We're not responsible for what members do, online or in person.
      </p>

      <H>The service</H>
      <p>
        Queer Club is provided "as is", without guarantees that it will always be available or
        error-free. To the fullest extent the law allows, we aren't liable for indirect or
        consequential losses arising from your use of it. Nothing here limits rights you have under
        the law where you live that can't be waived.
      </p>

      <H>Ending your membership</H>
      <p>
        You can delete your account any time from My profile. We can suspend or remove accounts that
        break these terms or put others at risk.
      </p>

      <H>Changes and contact</H>
      <p>
        We may update these terms. If the change is meaningful we'll update the date above and tell
        members in the app, and continuing to use the club means you accept the new version. See also
        our <Link to="/privacy" className="text-pink-300 underline">Privacy Policy</Link>. Questions
        or concerns? <Contact />.
      </p>
    </LegalPage>
  )
}
