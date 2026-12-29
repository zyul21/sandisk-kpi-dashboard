import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  Cpu,
  Send,
  Sliders,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { Plant } from '../../shared/plants';
import {
  type ChatbotResponse,
  type WhatIfParams,
  answerNlpQuery,
  simulateWhatIf,
} from '../domain/insights';
import { computeKpiSummary } from '../domain/kpis';
import type {
  FGUnit,
  ProductionBatch,
  ProductionLine,
  RootCauseItem,
  ThresholdAlert,
} from '../domain/types';

interface AiInsightsChatbotProps {
  plants: Plant[];
  lines: ProductionLine[];
  batches: ProductionBatch[];
  fgUnits: FGUnit[];
  rootCauses: RootCauseItem[];
  alerts: ThresholdAlert[];
  initialPrompt: string | null;
  onConsumeInitialPrompt: () => void;
  onDrillDownTarget: (target: { plantId?: string; lineId?: string; batchId?: string }) => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  response?: ChatbotResponse;
  timestamp: string;
}

const SUGGESTED_PROMPTS = [
  'Why is defect rate high on Line 3?',
  'Show blocked FG units in Penang',
  'Predict yield drop for next shift (t+1)',
];

export const AiInsightsChatbot: React.FC<AiInsightsChatbotProps> = ({
  plants,
  lines,
  batches,
  fgUnits,
  rootCauses,
  alerts,
  initialPrompt,
  onConsumeInitialPrompt,
  onDrillDownTarget,
}) => {
  const baseline = useMemo(() => computeKpiSummary(batches), [batches]);

  // Decision Intelligence / What-If Simulator state (Slide 16)
  const [whatIf, setWhatIf] = useState<WhatIfParams>({
    thermalDriftC: 6,
    lineSpeedPct: 105,
    humidityRh: 37,
  });

  const simResult = useMemo(() => simulateWhatIf(baseline, whatIf), [baseline, whatIf]);

  // NLP Chatbot state (Slide 13 & Slide 17)
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const initialReply = answerNlpQuery('Why is defect rate high on Line 3?', {
      plants,
      lines,
      batches,
      fgUnits,
      rootCauses,
      alerts,
    });
    return [
      {
        id: 'msg-init-user',
        sender: 'user',
        text: 'Why is defect rate high on Line 3?',
        timestamp: '16:25',
      },
      {
        id: 'msg-init-ai',
        sender: 'ai',
        text: initialReply.answer,
        response: initialReply,
        timestamp: '16:25',
      },
    ];
  });

  const submitQuery = (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    const now = new Date().toTimeString().slice(0, 5);
    const reply = answerNlpQuery(trimmed, {
      plants,
      lines,
      batches,
      fgUnits,
      rootCauses,
      alerts,
    });

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: trimmed,
        timestamp: now,
      },
      {
        id: `a-${Date.now() + 1}`,
        sender: 'ai',
        text: reply.answer,
        response: reply,
        timestamp: now,
      },
    ]);
    setInputText('');
  };

  useEffect(() => {
    if (initialPrompt) {
      submitQuery(initialPrompt);
      onConsumeInitialPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  return (
    <div className="space-y-5">
      {/* Top Theoretical AI Strip (Slide 16) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#4A0E17]">
            <Cpu className="w-4 h-4 text-[#E1251B]" />
            Digital Twin (t+1 Horizon)
          </div>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Predicts near-future production state at <span className="font-semibold">t+1 (94.2% yield)</span> and flags defects before shift escalation.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#4A0E17]">
            <Activity className="w-4 h-4 text-[#E1251B]" />
            Model Predictive Control (MPC)
          </div>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Computes corrective control vectors (e.g., <span className="font-mono-num font-semibold">-6°C Zone-4 PID</span>, <span className="font-mono-num font-semibold">45% RH</span>) to recover yield.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-bold text-[#4A0E17]">
            <Sparkles className="w-4 h-4 text-[#E1251B]" />
            Decision Intelligence
          </div>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            Interactive What-If sensitivity simulator for OEE, Yield %, and FG Blocked impact with reduced decision latency.
          </p>
        </div>
      </div>

      {/* Main Split: NLP Chatbot + Ranked Root Cause Analysis */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: NLP Chatbot Interface (Slide 13 & 17) */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl shadow-2xs flex flex-col h-[560px]">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#4A0E17] text-white flex items-center justify-center">
                <Bot className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Automated NLP Recommender & RCA Assistant
                </h2>
                <p className="text-[11px] text-slate-500">
                  Sample answers. Danial&apos;s AI engine is not linked yet
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              NL Query Ready
            </span>
          </div>

          {/* Suggested Prompts */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => submitQuery(p)}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-[#4A0E17] hover:text-[#4A0E17] transition-colors cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Message Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[#4A0E17] text-white'
                      : 'bg-slate-100 text-slate-800 border border-slate-200'
                  }`}
                >
                  <p>{m.text}</p>

                  {m.response && (
                    <div className="mt-3 pt-2.5 border-t border-slate-200/80 space-y-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#4A0E17]">
                          Ranked Root Causes
                        </div>
                        <ul className="mt-1 space-y-1 text-[11px] text-slate-700">
                          {m.response.rankedCauses.map((cause, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="text-[#E1251B] font-bold">•</span>
                              <span>{cause}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-white rounded-lg p-2.5 border border-slate-200 text-[11px]">
                        <span className="font-bold text-[#4A0E17]">Corrective Vector: </span>
                        {m.response.recommendedAction}
                      </div>
                      {m.response.drillDownTarget && (
                        <button
                          onClick={() =>
                            onDrillDownTarget({
                              plantId: m.response?.drillDownTarget?.plantId,
                              lineId: m.response?.drillDownTarget?.lineId,
                              batchId: m.response?.drillDownTarget?.batchId,
                            })
                          }
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#E1251B] hover:underline cursor-pointer"
                        >
                          {m.response.drillDownTarget.label}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  <div
                    className={`mt-1.5 text-[10px] ${
                      m.sender === 'user' ? 'text-rose-200' : 'text-slate-400'
                    }`}
                  >
                    {m.timestamp}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQuery(inputText);
            }}
            className="p-3 border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder='Ask e.g. "Why is defect rate high on Line 3?"'
              className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#4A0E17]"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-[#4A0E17] text-white text-xs font-semibold hover:bg-[#33080F] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>

        {/* Right: Ranked Historical Root Causes + What-If Decision Intelligence */}
        <div className="xl:col-span-6 space-y-5">
          {/* Ranked Root Causes (Slide 10 & 12) */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Ranked Historical Root Causes (FG Blockages)
                </h2>
                <p className="text-xs text-slate-500">
                  Automated root-cause ranking from historical defect & telemetry patterns
                </p>
              </div>
              <span className="text-[11px] font-semibold text-[#4A0E17] bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                80% Faster RCA
              </span>
            </div>

            <div className="space-y-2.5">
              {rootCauses.map((rc) => (
                <div
                  key={rc.id}
                  className="p-3 rounded-lg border border-slate-200 hover:border-[#4A0E17]/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#4A0E17] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        #{rc.rank}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-slate-900">{rc.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {rc.category} · {rc.modelSource} · Lines: {rc.affectedLines.join(', ')}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono-num font-bold text-[#E1251B] shrink-0">
                      {rc.confidencePct}% conf.
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-50 rounded px-2.5 py-1.5">
                    <span className="text-slate-700">{rc.recommendedAction}</span>
                    <span className="font-mono-num font-semibold text-slate-600 shrink-0">
                      {rc.fgBlockedImpact} FG · {rc.yieldImpactPct}% yield
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Decision Intelligence What-If Simulator (Slide 16) */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#E1251B]" />
                  Decision Intelligence · What-If OEE & Yield Simulator
                </h2>
                <p className="text-xs text-slate-500">
                  Adjust MPC process parameters to project next-shift Yield %, Defect Rate, and Risk
                </p>
              </div>
              <button
                onClick={() =>
                  setWhatIf({ thermalDriftC: 0, lineSpeedPct: 100, humidityRh: 45 })
                }
                className="text-[11px] font-semibold px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
              >
                Apply Optimal MPC
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">Oven Thermal Drift</span>
                  <span className="font-mono-num font-bold text-slate-900">
                    {whatIf.thermalDriftC > 0 ? `+${whatIf.thermalDriftC}` : whatIf.thermalDriftC}°C
                  </span>
                </div>
                <input
                  type="range"
                  min={-5}
                  max={12}
                  value={whatIf.thermalDriftC}
                  onChange={(e) =>
                    setWhatIf({ ...whatIf, thermalDriftC: Number(e.target.value) })
                  }
                  className="w-full accent-[#4A0E17] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">Line Speed</span>
                  <span className="font-mono-num font-bold text-slate-900">
                    {whatIf.lineSpeedPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={85}
                  max={118}
                  value={whatIf.lineSpeedPct}
                  onChange={(e) =>
                    setWhatIf({ ...whatIf, lineSpeedPct: Number(e.target.value) })
                  }
                  className="w-full accent-[#4A0E17] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 font-medium">Cleanroom RH</span>
                  <span className="font-mono-num font-bold text-slate-900">
                    {whatIf.humidityRh}%
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={55}
                  value={whatIf.humidityRh}
                  onChange={(e) =>
                    setWhatIf({ ...whatIf, humidityRh: Number(e.target.value) })
                  }
                  className="w-full accent-[#4A0E17] cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div>
                <div className="text-[10px] uppercase text-slate-400 font-semibold">
                  Projected Yield
                </div>
                <div className="text-lg font-bold font-mono-num text-slate-900 flex items-center gap-1">
                  {simResult.projectedYieldPct}%
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400 font-semibold">
                  Projected Defect
                </div>
                <div className="text-lg font-bold font-mono-num text-slate-900">
                  {simResult.projectedDefectRate}%
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400 font-semibold">
                  Projected OEE
                </div>
                <div className="text-lg font-bold font-mono-num text-slate-900">
                  {simResult.projectedOeePct}%
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-400 font-semibold">
                  Risk / FG Est.
                </div>
                <div className="text-lg font-bold font-mono-num text-[#E1251B]">
                  {simResult.riskScore}/100{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({simResult.projectedFgBlocked} FG)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
