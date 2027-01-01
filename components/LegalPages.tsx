import type { Locale } from '../lib/i18n';
import { CLUB, localePath } from '../lib/i18n';
import { COMPANY } from '../lib/legal';

// English is the binding text. The Dutch pages show the same text with a short note,
// until a Dutch translation is written.
const nlNote = 'De Engelse tekst hieronder is de geldende versie. Een Nederlandse vertaling volgt. Vragen? Mail ons gerust.';

function Who() {
  const details = [COMPANY.address, COMPANY.kvk && `Chamber of Commerce (KvK) ${COMPANY.kvk}`, COMPANY.vat && `VAT ${COMPANY.vat}`].filter(Boolean);
  return <p><strong>{COMPANY.name}</strong>{details.length ? `, ${details.join(', ')}` : ''}. E-mail: <strong>{COMPANY.email}</strong>.</p>;
}

export function Terms({ lang }: { lang: Locale }) {
  return (
    <article className="legal">
      {lang === 'nl' && <p className="card">{nlNote}</p>}
      <p className="hint">Last updated {COMPANY.updated}</p>

      <h2>1. Who we are</h2>
      <Who />
      <p>These terms apply to app.astrologybird.com, your AstrologyBird account and the {CLUB} membership.</p>

      <h2>2. What AstrologyBird is, and is not</h2>
      <p>AstrologyBird offers astrology, oracle cards and reflection for self-knowledge and enjoyment. Charts are calculated with Swiss Ephemeris; their meaning is interpretation, not fact.</p>
      <p><strong>Nothing on AstrologyBird is medical, psychological, legal or financial advice, and we never promise outcomes</strong> in love, health, money or anything else. Make important decisions with a qualified professional. If you are in crisis or thinking about harming yourself, contact your local emergency number or a crisis line straight away.</p>
      <p>You must be 16 or older to create an account.</p>

      <h2>3. Ask the Bird is an AI</h2>
      <p>Ask the Bird and the notes in the AstrologyBird e-mail are written by artificial intelligence, not by a person. The AI can be wrong or incomplete. Read its answers as a mirror to think with, not as the truth about you or anyone else.</p>

      <h2>4. Your account</h2>
      <p>You sign in with a link sent to your e-mail address. Keep access to that mailbox safe. Only save other people&apos;s birth details if you have a good reason to and they would not object. You can delete people, your birth details and your account at any time.</p>

      <h2>5. {CLUB} membership</h2>
      <ul>
        <li>{CLUB} membership is a subscription: monthly (€9.99) or yearly (€89). We use the Dutch small business scheme (KOR), so no VAT is charged.</li>
        <li>Payments are handled by Stripe. The subscription renews automatically at the end of each period until you cancel.</li>
        <li>You can cancel at any time under <a href={localePath(lang, '/membership')}>Manage membership</a>. Your access continues until the end of the period you paid for. We do not refund part-periods.</li>
        <li>We may change prices for future periods. We tell you at least 30 days in advance and you can cancel before the change.</li>
        <li>If a payment fails, we may pause member features until it is paid.</li>
      </ul>

      <h2>6. Right of withdrawal</h2>
      <p>As a consumer in the EU you normally have 14 days to withdraw from an online purchase. The membership gives you digital content and features right away. Before paying, you ask us to start immediately and confirm that you lose your right of withdrawal once access starts. Without that confirmation we cannot start your membership. You can still cancel any time as described above.</p>

      <h2>7. Booking a reader</h2>
      <p>Readers on AstrologyBird are independent. When you book a reading, you buy it from the reader: the reader is the seller, sets the price and the offer, and is responsible for the reading. AstrologyBird is an intermediary. We arrange the booking and take your payment in the name and for the account of the reader, through Stripe. Your payment to us counts as payment to the reader. We hold it until the session has happened and then pass it on to the reader, minus our fee. The price you see is the price you pay; our fee is charged to the reader, not to you.</p>
      <ul>
        <li>The reader has 48 hours to accept. If they don&apos;t, or they say no, you get the full amount back automatically.</li>
        <li>You can cancel for a full refund until the reader accepts, and for a live or in-person session until 24 hours before it starts. If the reader cancels or doesn&apos;t show up, you get the full amount back.</li>
        <li>After the session you have 48 hours to tell us if something went wrong. We then decide between a refund and paying the reader.</li>
        <li>When booking you ask the reader to start within 14 days; once the reading is done you can no longer withdraw.</li>
        <li>Everything between you and the reader stays on AstrologyBird: links and contact details are blocked in messages. This protects your money.</li>
        <li>Sessions in person: the profile shows only the town. The reader shares the meeting place on the booking page once they accept, and only there. Meet in a public place or at the reader&apos;s practice, tell someone where you are going, and leave if you feel unsafe; you can then tell us on the booking page and we decide between a refund and paying the reader. AstrologyBird is not present at the meeting and is not responsible for the location. Later bookings with the same reader also go through AstrologyBird.</li>
      </ul>
      <p>For readers: you join for free. For each booking you accept, AstrologyBird charges you an intermediary fee (10% of the booking, at least €2), which we keep from the payment before passing the rest on. You sell your readings in your own name and are responsible for your own taxes, including any VAT on your readings. EU law (DAC7) requires us to report what you earn through AstrologyBird to the Dutch tax office once a year, and to send you a copy. You agree to serve clients you meet here only through AstrologyBird, also when you meet them in person; for sessions in person you meet in a public place or at your practice and share the place only on the booking page; a reader who breaks this, or The Bird Code, is removed.</p>

      <h2>8. Fair use</h2>
      <p>Do not misuse the service: no attempts to break in, scrape it at scale, resell access or use the Bird to harm others. We may suspend accounts that do.</p>
      <p>The {CLUB} chat is for people aged 18 and older and has house rules: be kind, share no links or contact details, no selling, nothing sexual. Others see only the name you choose there and the placements you choose to show (for example Venus in Libra); several placements together can give away your birthday, so showing them is always your own choice. You can also have private 1:1 chats, which only start once the other person says yes, and small invite-only circles of up to 12 people. Sky groups (for example everyone who shows Venus in Scorpio) are only open to people who show that placement. The house rules, the AI check, reports and blocks work the same in all of them. Never share your own or anyone else&apos;s full name or birth details in the chat. Every message is checked automatically, partly with AI, before it is posted. A message with hate or discrimination, threats or bullying, sexual content, drugs or illegal trade, advertising or scams, or someone else&apos;s private details is blocked and stored, and you get one warning. The second time, you lose access to the chat straight away and we may end your membership at the end of the period you paid for, without a refund for that period. We also remove messages and keep people out when we receive reports. A message in which someone says they are not safe is never punished; we show where to find help. Free accounts get a guest pass of limited minutes; members can stay as long as they like.</p>

      <h2>9. Our work</h2>
      <p>The AstrologyBird deck, card art, texts, videos and the Bird are ours. You may share screenshots and your own charts for personal use. The chart engine is open source under the AGPL-3.0 licence.</p>

      <h2>10. Liability</h2>
      <p>We do our best to keep AstrologyBird accurate and available, but cannot guarantee it is always error-free. Our liability is limited to the amount you paid us in the 12 months before the event, except where the law does not allow such a limit (for example in case of intent or gross negligence).</p>

      <h2>11. Changes and law</h2>
      <p>We may update these terms; for important changes we tell members by e-mail in advance. Dutch law applies, without taking away the mandatory protection of the country where you live. Questions or complaints: <strong>{COMPANY.email}</strong>. We answer within 14 days.</p>
    </article>
  );
}

export function Privacy({ lang }: { lang: Locale }) {
  return (
    <article className="legal">
      {lang === 'nl' && <p className="card">{nlNote}</p>}
      <p className="hint">Last updated {COMPANY.updated}</p>

      <h2>Who is responsible</h2>
      <Who />
      <p>We are the controller for the personal data processed on app.astrologybird.com. Birth details are personal, so we keep this short and strict.</p>

      <h2>Without an account</h2>
      <p>Your birth details are sent to our chart engine to calculate the chart and are not stored. The last details you entered are remembered only in your own browser, so the form is filled in next time.</p>

      <h2>What we keep when you have an account</h2>
      <ul>
        <li><strong>E-mail address and name</strong>, to sign you in and address you.</li>
        <li><strong>Your birth date, time and place</strong>, and those of people you save, to calculate charts, relationships and Your Constellation.</li>
        <li><strong>Your conversations with the Bird</strong>, so the conversation can continue and to count free questions.</li>
        <li><strong>The club chat</strong>: the name and placements you chose to show there, your messages in rooms, sky groups, circles and private chats, who you asked for or accepted a private chat with, the circles you made, joined or were invited to, the minutes you spent there, and the reports and blocks you made. Other people only see your chosen name, placements and messages (a private message only the person you write with, a circle message only the people in that circle), never your e-mail, real name or birth details. If you use &quot;fill in from my chart&quot;, we read your own saved chart to suggest placements; nothing is shown until you save it. To suggest people whose chart may click with yours, we compare only the placements people chose to show, and only among people who were in the club in the last 30 days. If you leave mails about private chats on, we e-mail you when someone asks for a private chat or writes to you while you are away (at most once every 6 hours, never with the message itself); you can turn this off under Edit profile. Reported messages are read by us to keep the chat safe. Each message is sent to Anthropic&apos;s AI for a house-rules check before it is posted; blocked messages and warnings are kept so the two-strike rule can work.</li>
        <li><strong>Digest settings</strong> and which days a digest was sent.</li>
        <li><strong>Bookings with a reader</strong>: what you booked, your first name, your question, the messages and the reading, for sessions in person the meeting place the reader gives, and the payment status. The reader sees your first name, question and messages, never your e-mail address.</li>
        <li><strong>If you are a reader</strong>: your profile, your offers, and the tax details EU law (DAC7) asks us to report once a year to the Dutch tax office: legal name, address, date of birth, tax and VAT number, bank account, and what you earned per quarter. Stripe checks your identity and handles your payouts.</li>
        <li><strong>Membership details</strong>: plan, status, renewal date, Stripe customer number and the moment you asked for immediate access. We never see or store your card or bank details.</li>
      </ul>

      <h2>Why we may use it</h2>
      <ul>
        <li>To provide your account, charts, the Bird and the membership you asked for (performance of a contract).</li>
        <li>To send the AstrologyBird e-mail (monthly, or a weekly recap for members), only when you switch it on (consent, which you can withdraw in your account).</li>
        <li>To keep the service safe and working (legitimate interest).</li>
        <li>To keep payment records for 7 years, as Dutch tax law requires, and to report readers&apos; earnings under DAC7 (legal obligation).</li>
      </ul>

      <h2>Who helps us</h2>
      <ul>
        <li><strong>Supabase</strong>: database and sign-in, stored in the EU (Ireland).</li>
        <li><strong>Vercel</strong>: hosting of the website and its server functions.</li>
        <li><strong>Anthropic</strong>: the AI model behind the Bird. Your question, your chart and today&apos;s sky are sent to it to write the answer. Club chat messages are also sent to it for the house-rules check. Under Anthropic&apos;s commercial terms this data is not used to train its models.</li>
        <li><strong>Stripe</strong>: payments, invoices and payouts to readers.</li>
        <li><strong>Daily</strong>: the private video room for live readings. Video is not recorded.</li>
        <li><strong>Resend</strong>: sending sign-in links and the AstrologyBird e-mail.</li>
        <li><strong>Google</strong> (Tag Manager and Analytics): visit statistics, only after you agree in the cookie notice.</li>
      </ul>
      <p>Some of these companies are based in the United States. Where data leaves the EU, it is protected by the EU-US Data Privacy Framework or the European Commission&apos;s standard contractual clauses. We never sell your data and we do not use advertising trackers.</p>

      <h2>Cookies</h2>
      <p>We use the cookies needed to keep you signed in, and one cookie that remembers your cookie choice. Only if you say yes, we also load Google Tag Manager and Google Analytics to count visits and see which pages are used. Those set their own cookies (_ga) and send your IP address, browser and the page address to Google. We do not load Google on your account, the Bird, the club chat or sign-in pages, or on pages whose address contains a saved chart, so your birth details, chats and e-mail never go to Google. We use no advertising cookies.</p>
      <p>You can change your choice at any time: <a href="?cookies=open">cookie settings</a>.</p>

      <h2>How long</h2>
      <p>Account data stays until you delete it or your account. Deleting your account removes your birth details, saved people, Bird conversations and club chat messages. Payment records are kept for 7 years.</p>

      <h2>Your rights</h2>
      <p>You may see, correct, download or delete your data, and object to or limit its use. Most of this you can do in your account; for anything else e-mail <strong>{COMPANY.email}</strong>. We answer within one month. You may also complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens).</p>

      <h2>Age</h2>
      <p>AstrologyBird accounts are for people aged 16 and older.</p>
    </article>
  );
}
