import type { ExtractionMode } from './extract';

/**
 * Agent activity trail — the honest record of what ran, in order.
 *
 * Every step the pipeline really runs is a row here, with a live
 * status (queued → working → done / failed), the activity line
 * describing what it is doing RIGHT NOW, and a one-line result when
 * it finishes. Nothing is faked: a row only appears for a step the
 * code actually runs, and a step's status only changes when that
 * step really starts / finishes / fails.
 *
 * Kinds: 'agent' = a model call (Extractor, Verifier, Comparison,
 * Q&A, Deep-dive). 'check' = deterministic code — the risk rubric
 * and the fact lookup. A check is NEVER labelled as an agent: its
 * row says "rules, no AI" / "on this device, no AI".
 */

export type AgentKind = 'agent' | 'check';

export type AgentStatus = 'queued' | 'working' | 'done' | 'failed';

export interface AgentStep {
  /** Stable id, unique inside one trail. */
  id: string;
  /** Display name, e.g. "Extractor · Cloud", "Risk check" (the badge carries "Rules · no AI"). */
  name: string;
  kind: AgentKind;
  /** One line on what this step does. */
  detail: string;
}

export interface AgentEvent extends AgentStep {
  status: AgentStatus;
  /** What the step is doing right now (while working) or did last. */
  activity: string;
  startedAt: number | null;
  finishedAt: number | null;
  /** One-line result when done, or the error message when failed. */
  result: string | null;
}

/** The three steps of one analysis run, in the order they run. */
export function pipelineStepPlan(
  mode: ExtractionMode,
  opts?: { label?: string; key?: string },
): AgentStep[] {
  const where = mode === 'only_on_device' ? 'On device' : 'Cloud';
  const tag = opts?.label ? ` — ${opts.label}` : '';
  const key = opts?.key ? `-${opts.key}` : '';
  return [
    {
      id: `extractor${key}`,
      name: `Extractor${tag} · ${where}`,
      kind: 'agent',
      detail: 'Reads the letter and pulls the 17 fields.',
    },
    {
      id: `verifier${key}`,
      name: `Verifier${tag}`,
      kind: 'agent',
      detail: 'Second pass — checks every fact against the letter’s exact words.',
    },
    {
      id: `risk${key}`,
      name: `Risk check${tag}`,
      kind: 'check',
      detail: 'Scores the verified facts against the rubric, in code.',
    },
  ];
}

/** The Comparison agent's single step (Step 15 — words the ranking). */
export function comparisonStep(): AgentStep {
  return {
    id: 'comparison',
    name: 'Comparison agent',
    kind: 'agent',
    detail: 'Words the already-decided ranking in plain language.',
  };
}

/** The Q&A agent's single step (Step 16 — cloud answers only). */
export function qaAgentStep(): AgentStep {
  return {
    id: 'qa',
    name: 'Q&A agent',
    kind: 'agent',
    detail: 'Answers from the fact sheet and quotes — never the letter.',
  };
}

/** The no-model fact lookup (Step 16, cloud off) — a check, not an agent. */
export function qaLookupStep(): AgentStep {
  return {
    id: 'qa-lookup',
    name: 'Fact lookup',
    kind: 'check',
    detail: 'Matches your question against the verified facts, in code.',
  };
}

/** The Deep-dive agent's single step (Step 5 — explains one flag). */
export function deepDiveStep(): AgentStep {
  return {
    id: 'deepdive',
    name: 'Deep-dive agent',
    kind: 'agent',
    detail: 'Explains one clause in plain words — never legal advice.',
  };
}

/**
 * The idle rail: every agent plus the rules check, queued, before
 * any run — so the agents are visible before you press Analyse, the
 * way the research agent shows its crew idle. Names carry no
 * on-device/cloud label here: routing has not decided where the
 * next run will go yet. The risk check is a 'check', never an agent.
 */
export function idlePlanEvents(): AgentEvent[] {
  const steps: AgentStep[] = [
    {
      id: 'extractor',
      name: 'Extractor',
      kind: 'agent',
      detail: 'Pulls the facts out of the letter — role, pay, notice, fees, bond.',
    },
    {
      id: 'verifier',
      name: 'Verifier',
      kind: 'agent',
      detail: 'Checks every fact against the letter’s exact words.',
    },
    {
      id: 'risk',
      name: 'Risk check',
      kind: 'check',
      detail: 'Flags risky clauses by fixed rules — deposit, bond, notice, non-compete.',
    },
    {
      id: 'comparison',
      name: 'Comparison agent',
      kind: 'agent',
      detail: 'Ranks two offers side by side, with a reason for every row.',
    },
    {
      id: 'qa',
      name: 'Q&A agent',
      kind: 'agent',
      detail: 'Answers from the facts and quotes only — never from a guess.',
    },
    {
      id: 'deepdive',
      name: 'Deep-dive agent',
      kind: 'agent',
      detail: 'Explains a risky clause in plain words.',
    },
  ];
  return steps.map((step) => ({
    ...step,
    status: 'queued' as AgentStatus,
    activity: 'Waiting…',
    startedAt: null,
    finishedAt: null,
    result: null,
  }));
}

/**
 * The pipeline stepper's view model (28 Nov 2026, professional
 * redesign): the three analysis stages, from the idle plan or the
 * live trail, so the stepper and the rail can never disagree. Pure
 * — the component only renders what this returns.
 */
export interface PipelineStageView {
  id: string;
  index: number;
  /** Base name, without the run location (that lives in `where`). */
  name: string;
  detail: string;
  /** Where it runs: "On-device / Cloud" before routing decides,
      the real location during a run, "Rules · no AI" for the check. */
  where: string;
  isCheck: boolean;
  status: AgentStatus;
  /** Activity line while working, one-line result when done,
      error message when failed, null while queued. */
  line: string | null;
}

const PLAN_WHERE = ['On-device / Cloud', 'On-device / Cloud', 'Rules · no AI'];

/** One-line detail per stage, for the stepper's narrow cards — the
    rail keeps the longer idle-plan detail. */
const SHORT_DETAIL: Record<string, string> = {
  extractor: 'Pulls the facts out of the letter.',
  verifier: 'Checks every fact against the letter.',
  risk: 'Flags risky clauses by fixed rules.',
};

export function derivePipelineStages(events: AgentEvent[] | null): PipelineStageView[] {
  const idle = idlePlanEvents().slice(0, 3);
  return idle.map((step, i) => {
    const live = events?.find((e) => e.id === step.id || e.id.startsWith(`${step.id}-`));
    if (!live) {
      return {
        id: step.id,
        index: i + 1,
        name: step.name,
        detail: SHORT_DETAIL[step.id] ?? step.detail,
        where: PLAN_WHERE[i],
        isCheck: step.kind === 'check',
        status: 'queued' as AgentStatus,
        line: null,
      };
    }
    const parts = live.name.split('·');
    return {
      id: step.id,
      index: i + 1,
      name: parts[0]?.trim() || step.name,
      detail: SHORT_DETAIL[step.id] ?? step.detail,
      where: step.kind === 'check' ? 'Rules · no AI' : (parts[1]?.trim() ?? PLAN_WHERE[i]),
      isCheck: step.kind === 'check',
      status: live.status,
      line: live.status === 'queued' ? null : live.activity,
    };
  });
}

export type PipelineOverall = 'ready' | 'running' | 'done' | 'failed';

export function pipelineOverallStatus(stages: PipelineStageView[]): PipelineOverall {
  if (stages.some((s) => s.status === 'failed')) return 'failed';
  if (stages.some((s) => s.status === 'working')) return 'running';
  if (stages.length > 0 && stages.every((s) => s.status === 'done')) return 'done';
  return 'ready';
}

/**
 * Mutable trail with immutable snapshots: every mutation returns a
 * fresh array of fresh event objects, so React state updates and an
 * old snapshot never changes under the UI.
 */
export class AgentTrail {
  private readonly events: AgentEvent[] = [];
  private readonly now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  /** Add a step to the plan, waiting its turn. */
  queue(step: AgentStep): AgentEvent {
    const event: AgentEvent = {
      ...step,
      status: 'queued',
      activity: 'Waiting…',
      startedAt: null,
      finishedAt: null,
      result: null,
    };
    this.events.push(event);
    return { ...event };
  }

  /** Mark a step working, with its first activity line. */
  start(id: string, activity: string): void {
    const event = this.find(id);
    if (!event || event.status === 'done' || event.status === 'failed') return;
    event.status = 'working';
    event.activity = activity;
    event.startedAt = this.now();
  }

  /** Replace the activity line of a working step. */
  update(id: string, activity: string): void {
    const event = this.find(id);
    if (!event || event.status !== 'working') return;
    event.activity = activity;
  }

  /** Mark a step done, with its one-line result. */
  finish(id: string, result: string): void {
    const event = this.find(id);
    if (!event || event.status === 'done' || event.status === 'failed') return;
    event.status = 'done';
    event.finishedAt = this.now();
    event.result = result;
    event.activity = result;
  }

  /** Mark a step failed, with the honest error message. */
  fail(id: string, message: string): void {
    const event = this.find(id);
    if (!event || event.status === 'done' || event.status === 'failed') return;
    event.status = 'failed';
    event.finishedAt = this.now();
    event.result = message;
    event.activity = message;
  }

  /** Fail every step still working — the run ended in error. */
  failWorking(message: string): void {
    for (const event of this.events) {
      if (event.status === 'working') this.fail(event.id, message);
    }
  }

  /** A fresh copy of the trail, in the order the steps were queued. */
  snapshot(): AgentEvent[] {
    return this.events.map((e) => ({ ...e }));
  }

  private find(id: string): AgentEvent | undefined {
    return this.events.find((e) => e.id === id);
  }
}
