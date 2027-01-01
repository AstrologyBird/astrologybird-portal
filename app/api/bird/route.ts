import Anthropic from '@anthropic-ai/sdk';
import { supabaseServer } from '../../../lib/supabase/server';
import type { PersonRow, ProfileRow } from '../../../lib/people';
import type { Chart } from '../../../lib/chart-types';
import { FREE_BIRD_QUESTIONS, isMember, questionsUsedThisMonth } from '../../../lib/membership';
import { cardOfTheDay, describeChart, describeTransits, moonPhase, natalChart, personalTransits, personChart, skyNow } from '../../../lib/sky';
import { BIRD_CHAT, BIRD_PERSONA, PERSON_TOOL, SKY_TOOL, skyContext } from '../../../lib/bird-prompt';
import { describePeriod, describeSynastry, isoDay, MAX_PERIOD_DAYS, periodTransits } from '../../../lib/period-transits';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_QUESTION = 1000;
const HISTORY = 20;

const MAX_TOOL_ROUNDS = 3;

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** Runs the sky_for_period tool; errors go back to the model as text so it can retry or answer without. */
async function runSkyTool(natal: Chart, input: unknown): Promise<{ content: string; isError: boolean }> {
  const i = (input ?? {}) as { start?: unknown; end?: unknown };
  const start = isoDay(i.start);
  const end = isoDay(i.end);
  if (!start || !end) return { content: 'start and end must be dates as YYYY-MM-DD', isError: true };
  if (end < start) return { content: 'end is before start', isError: true };
  if ((Date.parse(end) - Date.parse(start)) / 86400000 > MAX_PERIOD_DAYS) return { content: `period is longer than ${MAX_PERIOD_DAYS} days; ask for a shorter one`, isError: true };
  try {
    return { content: describePeriod(await periodTransits(natal, start, end), Boolean(natal.angles)), isError: false };
  } catch (err) {
    console.error('bird sky tool failed', err);
    return { content: 'the chart engine could not compute this period right now; answer from the natal chart only and say the timing could not be checked', isError: true };
  }
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Runs the person_chart tool: a saved person's chart plus synastry with the asker. */
async function runPersonTool(natal: Chart, people: PersonRow[], profile: ProfileRow, input: unknown): Promise<{ content: string; isError: boolean }> {
  const name = typeof (input as { name?: unknown })?.name === 'string' ? norm((input as { name: string }).name) : '';
  const person = name ? people.find((p) => norm(p.name) === name)
    ?? people.find((p) => norm(p.name).split(/\s+/)[0] === name.split(/\s+/)[0])
    ?? people.find((p) => norm(p.name).includes(name) || name.includes(norm(p.name))) : undefined;
  if (!person) {
    return { content: `No saved person called that. Saved: ${people.map((p) => p.name).join(', ') || 'nobody yet'}. Answer from the asker's own chart and sky, then invite them to add this person's birth date.`, isError: false };
  }
  try {
    const chart = await personChart(person, profile.house_system);
    return {
      content: `${person.name}${person.relation ? ` (${person.relation})` : ''}, born ${person.birth_date}${person.time_unknown ? ', birth time unknown' : ''}.\n${describeChart(chart)}\n\nSynastry with the asker:\n${describeSynastry(natal, chart, 'asker', person.name)}`,
      isError: false,
    };
  } catch (err) {
    console.error('bird person tool failed', err);
    return { content: 'the chart engine could not compute this chart right now; answer from the asker\'s own chart', isError: true };
  }
}

async function context() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile } = await sb.from('profiles').select('*').eq('id', user.id).single<ProfileRow>();
  const [member, used] = await Promise.all([isMember(sb, user.id), questionsUsedThisMonth(sb, user.id)]);
  return { sb, user, profile, member, used, remaining: member ? null : Math.max(0, FREE_BIRD_QUESTIONS - used) };
}

/** Conversation so far plus the person's quota. */
export async function GET() {
  const ctx = await context();
  if (!ctx) return json({ error: 'signin' }, 401);
  const { data } = await ctx.sb.from('bird_messages').select('id,role,content,created_at')
    .eq('owner_id', ctx.user.id).order('created_at', { ascending: false }).limit(50);
  return json({
    messages: (data ?? []).reverse(), member: ctx.member, remaining: ctx.remaining, limit: FREE_BIRD_QUESTIONS,
    hasProfile: Boolean(ctx.profile?.birth_date && ctx.profile.lat !== null),
    card: ctx.profile ? cardOfTheDay(ctx.user.id) : null,
  });
}

/** Ask a question; the answer streams back as plain text. */
export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'unavailable' }, 503);
  const ctx = await context();
  if (!ctx) return json({ error: 'signin' }, 401);
  const { sb, user, profile, member, remaining } = ctx;

  const body = await req.json().catch(() => null) as { message?: unknown } | null;
  const question = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!question || question.length > MAX_QUESTION) return json({ error: 'length' }, 400);
  if (!profile) return json({ error: 'profile' }, 400);
  if (!member && remaining === 0) return json({ error: 'quota' }, 402);

  const natalP = natalChart(profile);
  if (!natalP) return json({ error: 'profile' }, 400);

  const [natal, sky, history, peopleRes] = await Promise.all([
    natalP, skyNow(),
    sb.from('bird_messages').select('role,content').eq('owner_id', user.id).order('created_at', { ascending: false }).limit(HISTORY),
    sb.from('people').select('*').order('created_at').limit(50),
  ]);
  const people = (peopleRes.data ?? []) as PersonRow[];

  const { error: insertError } = await sb.from('bird_messages').insert({ owner_id: user.id, role: 'user', content: question });
  if (insertError) return json({ error: 'save' }, 500);

  const card = cardOfTheDay(user.id);
  const lang = profile.locale === 'nl' ? 'nl' : 'en';
  const system = skyContext({
    name: profile.display_name, natal: describeChart(natal), transits: describeTransits(personalTransits(sky, natal, 8)),
    moonPhase: moonPhase(sky).key, today: new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(new Date()),
    card: { ...card.en, name: card.en.name, title: card.en.title },
  }) + `\n\nPeople they saved (use person_chart for their chart): ${people.length ? people.map((p) => `${p.name}${p.relation ? ` (${p.relation})` : ''}`).join(', ') : 'none yet'}.`
    + (lang === 'nl' ? '\n\nTheir account language is Dutch.' : '');

  // Past turns, oldest first; the API needs strictly alternating roles starting with the user.
  const past: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of (history.data ?? []).reverse()) {
    const role = m.role as 'user' | 'assistant';
    if (!past.length && role !== 'user') continue;
    const last = past[past.length - 1];
    if (last && last.role === role) last.content = `${last.content}\n\n${m.content}`;
    else past.push({ role, content: m.content });
  }
  if (past.length && past[past.length - 1].role === 'user') past.pop();

  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [...past, { role: 'user', content: question }];
  const ask = (tools: boolean) => client.beta.messages.stream({
    model: 'claude-sonnet-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: [
      { type: 'text', text: `${BIRD_PERSONA}\n\n${BIRD_CHAT}`, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: system },
    ],
    tools: [SKY_TOOL, PERSON_TOOL],
    // On the last round the tool stays defined (earlier turns use it) but may not be called again.
    ...(tools ? {} : { tool_choice: { type: 'none' as const } }),
    messages,
  });

  const encoder = new TextEncoder();
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      let answer = '';
      try {
        let final: Anthropic.Beta.BetaMessage | null = null;
        let pending = '';
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          const stream = ask(round < MAX_TOOL_ROUNDS - 1);
          for await (const event of stream) {
            if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
              // The chat shows plain text: drop Markdown bold/italics markers. A lone trailing
              // asterisk is held back in case the next chunk completes a "**".
              let text = pending + event.delta.text;
              pending = text.endsWith('*') ? '*' : '';
              if (pending) text = text.slice(0, -1);
              text = text.replace(/\*\*|__/g, '');
              answer += text;
              if (text) controller.enqueue(encoder.encode(text));
            }
          }
          if (pending) { answer += pending; controller.enqueue(encoder.encode(pending)); pending = ''; }
          final = await stream.finalMessage();
          if (final.stop_reason !== 'tool_use') break;
          const calls = final.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
          const results = await Promise.all(calls.map(async (call) => {
            const r = call.name === SKY_TOOL.name ? await runSkyTool(natal, call.input)
              : call.name === PERSON_TOOL.name ? await runPersonTool(natal, people, profile, call.input)
              : { content: 'unknown tool', isError: true };
            return { type: 'tool_result' as const, tool_use_id: call.id, content: r.content, is_error: r.isError };
          }));
          messages.push({ role: 'assistant', content: final.content }, { role: 'user', content: results });
          if (answer && !/\s$/.test(answer)) { answer += '\n\n'; controller.enqueue(encoder.encode('\n\n')); }
        }
        if (final?.stop_reason === 'refusal') {
          answer = lang === 'nl'
            ? 'Daar kan ik je helaas niet mee helpen. Stel je vraag gerust op een andere manier.'
            : "That's one I can't help with. Feel free to ask it another way.";
          controller.enqueue(encoder.encode(`\n\n${answer}`));
        }
        if (answer.trim()) await sb.from('bird_messages').insert({ owner_id: user.id, role: 'assistant', content: answer.slice(0, 8000) });
      } catch (err) {
        console.error('bird stream failed', err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
        controller.enqueue(encoder.encode(lang === 'nl'
          ? '\n\n(De verbinding met de sterren viel even weg. Probeer het zo nog eens.)'
          : '\n\n(The line to the stars dropped for a moment. Please try again.)'));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body$, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}
