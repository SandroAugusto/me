/**
 * Figures quoted by the semantic cache article, in both languages. Each one
 * comes from the results committed by GitHub Actions in the repository below
 * (README.md and results/); when a run changes them, change the number here
 * and both versions follow.
 */

export const REPO = "https://github.com/SandroAugusto/semantic-cache-false-hits";

/** The hand-written dataset (data/pairs.jsonl). */
export const PAIRS = { total: 56, paraphrases: 18, hardNegatives: 30, unrelated: 8 } as const;

/** Experiment 1: cosine similarity with nomic-embed-text, threshold swept from 0.50 to 0.99. */
export const THRESHOLD_ONLY = {
  sweep: [0.5, 0.99],
  paraphraseMean: 0.737,
  hardNegativeCategoryMeans: [0.81, 0.97],
  /** "Does the sponsor pay the participant?" against the same question reversed. */
  roleSwapSimilarity: 0.993,
  /** Every configuration needed a threshold above this to block all hard negatives. */
  safeThresholdAbove: 0.99,
  paraphrasesReusedAtSafePct: 0,
} as const;

/**
 * Experiment 1 on two more embedding models: mean similarity of paraphrases,
 * and the lowest and highest mean among the hard-negative categories.
 */
export const OTHER_EMBEDDING_MODELS = [
  { model: "mxbai-embed-large", paraphraseMean: 0.744, hardNegativeCategoryMeans: [0.761, 0.961] },
  { model: "bge-m3", paraphraseMean: 0.775, hardNegativeCategoryMeans: [0.808, 0.968] },
] as const;

/** Experiment 2: threshold plus an LLM judge, on the hand-written pairs. */
export const JUDGE_ON_PAIRS = {
  threshold: 0.6,
  /** qwen2.5:7b: hard negatives rejected, of PAIRS.hardNegatives. */
  rejectedGuided: 30,
  rejectedPlain: 29,
  /** Rule of three: the error rate 0 errors in 30 still allows, in percent. */
  ruleOfThreePct: 10,
  /** Pairs answered differently when the two questions are swapped, of PAIRS.total. */
  flippedByOrder: { small: 4, large: 1 },
  /**
   * Generation time above which the 7B judge saves time at this threshold, in
   * seconds: one order (plain and guided prompts), and both orders.
   */
  breakEvenSeconds: { oneOrder: [4.7, 5.0], bothOrders: 9.9 },
  /** Seconds per call of the 3B judge in two runs on the same kind of runner. */
  latencyBetweenRuns: [1.7, 0.9],
} as const;

/** Cross-encoder trained on duplicate questions (cross-encoder/quora-distilroberta-base). */
export const CROSS_ENCODER = {
  model: "cross-encoder/quora-distilroberta-base",
  /** Hand-written pairs, at a score threshold of 0.50. */
  onPairs: { threshold: 0.5, paraphrasesReusedPct: 17, hardNegativesAcceptedPct: 10 },
  /** Real questions, pair level: related questions accepted and rewrites reused, in percent. */
  matched: [
    { id: "cosine-0.85", cosine: true, threshold: 0.85, relatedAcceptedPct: 5.7, rewritesReusedPct: 61.0 },
    { id: "cross-0.50", cosine: false, threshold: 0.5, relatedAcceptedPct: 5.7, rewritesReusedPct: 49.9 },
    { id: "cosine-0.88", cosine: true, threshold: 0.88, relatedAcceptedPct: 2.3, rewritesReusedPct: 44.4 },
    { id: "cross-0.95", cosine: false, threshold: 0.95, relatedAcceptedPct: 2.2, rewritesReusedPct: 31.6 },
  ],
  millisecondsPerPair: 46,
} as const;

/** Track A: Medical Question Pairs against a whole cache. */
export const TRACK_A = {
  questions: 1524,
  sampledPerKind: 150,
  /** Threshold only, with the hand labels: related questions served a wrong answer, low and high end. */
  wrongAtThreshold: { threshold: 0.75, relatedServedPct: [38, 40] },
  /** Pair-by-pair test (part 1): the threshold that accepts only 1% of related questions. */
  onePercent: { threshold: 0.907, rewritesReusedPct: 29.5 },
  /** Whole-cache test, threshold only, at the highest threshold in its table. */
  wholeCacheMax: { threshold: 0.9, relatedWrongPct: 2.7, rewritesRightPct: 24.7 },
  /** Rewrites that matched a different cached question, at thresholds up to `upTo`. */
  otherOriginal: { pct: 3.3, upTo: 0.7 },
  /** qwen2.5:3b judge, with the hand labels. Seconds per query on CPU in the last two runs. */
  smallJudge: { relatedAcceptedPct: 6.0, secondsPerQuery: [1.2, 2.3] },
  /** qwen2.5:7b judge, on CPU. */
  largeJudge: { secondsPerQuery: 9.2, p95Seconds: 13.9 },
} as const;

/**
 * Hand labels for Track A hits on a different cached question (data/mqp-labels.csv
 * in the repository), at the threshold below. Wrong-answer rates are shown counting
 * every such hit as wrong, and with the labels (low and high end, since some stay unknown).
 */
export const HAND_LABELS = {
  pairs: 79,
  labeled: 71,
  unknown: 8,
  threshold: 0.7,
  relatedWrongPct: { allWrong: 77.3, labeled: [71.3, 75.3] },
  maxDropPoints: 7,
} as const;

/**
 * Wrong answers / answers saved per 1,000 queries with a close match, by share of related traffic.
 * Counts every hit on a different cached question as wrong, so wrong answers are an upper bound.
 */
export const PER_THOUSAND = {
  relatedSharesPct: [0, 10, 25, 50],
  policies: [
    { id: "threshold-0.80", threshold: 0.8, judge: null, cells: [[13, 773], [28, 696], [50, 580], [87, 387]] },
    { id: "threshold-0.85", threshold: 0.85, judge: null, cells: [[0, 540], [5, 486], [13, 405], [27, 270]] },
    { id: "judge-3b", threshold: 0.6, judge: "qwen2.5:3b", cells: [[0, 640], [7, 576], [18, 480], [37, 320]] },
    { id: "judge-7b", threshold: 0.6, judge: "qwen2.5:7b", cells: [[13, 860], [28, 774], [50, 645], [87, 430]] },
  ],
} as const;

/** Share of served hits that are wrong at 25% related traffic, in percent. */
export const WRONG_SHARE_AT_25 = { threshold085: 3.1, judge3b: 3.6, threshold080: 7.9, judge7b: 7.2 } as const;
