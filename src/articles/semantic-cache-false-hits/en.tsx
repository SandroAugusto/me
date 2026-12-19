import { formatter } from "@/lib/format";
import {
  CROSS_ENCODER,
  HAND_LABELS,
  JUDGE_ON_PAIRS,
  OTHER_EMBEDDING_MODELS,
  PAIRS,
  PER_THOUSAND,
  REPO,
  THRESHOLD_ONLY,
  TRACK_A,
  WRONG_SHARE_AT_25,
} from "./data";

const { n, pct } = formatter("en");

export function SemanticCacheEn() {
  return (
    <>
      <p className="article-lead">
        A semantic cache reuses an earlier LLM answer when a new question is &ldquo;close enough&rdquo; to one it has
        seen before. I wanted to know how often &ldquo;close enough&rdquo; gives back the answer to a different
        question. In the setups I tested, I couldn&rsquo;t find a similarity threshold that made the cache safe and
        still kept most of the savings. Adding an LLM judge looked perfect on my own test set, and then did much worse
        on real questions.
      </p>

      <h2>Why this matters</h2>
      <p>
        Semantic caching is a common pattern in LLM gateways, along with model routing and confidence thresholds. A
        cache hit means no model call, so it saves money. A miss costs you a call. A false hit is worse: the user gets
        a confident, well-written answer to a question they didn&rsquo;t ask. In clinical trials, &ldquo;what are the
        inclusion criteria?&rdquo; and &ldquo;what are the exclusion criteria?&rdquo; should never get the same answer.
      </p>
      <p>
        My hypothesis was that questions on the same topic but with a different meaning are as close in embedding space
        as real paraphrases. If that&rsquo;s true, no threshold can separate them.
      </p>

      <h2>Experiment 1: the threshold alone</h2>
      <p>
        I wrote {n(PAIRS.total)} pairs of questions about clinical trials. {n(PAIRS.paraphrases)} are paraphrases that
        should share an answer. {n(PAIRS.hardNegatives)} are &ldquo;hard negatives&rdquo;, where I changed one thing:
        an antonym, a negation, an entity, a number, the scope, or who does what to whom. The other{" "}
        {n(PAIRS.unrelated)} are unrelated. I embedded them with <code>nomic-embed-text</code> and swept the threshold
        from {n(THRESHOLD_ONLY.sweep[0], 2)} to {n(THRESHOLD_ONLY.sweep[1], 2)}.
      </p>
      <p>
        I was wrong, and in the bad direction. Hard negatives weren&rsquo;t as close as paraphrases. They were{" "}
        <strong>closer</strong>. Paraphrases averaged {n(THRESHOLD_ONLY.paraphraseMean, 3)} cosine similarity, and
        every hard-negative category averaged between {n(THRESHOLD_ONLY.hardNegativeCategoryMeans[0], 2)} and{" "}
        {n(THRESHOLD_ONLY.hardNegativeCategoryMeans[1], 2)}. &ldquo;Does the sponsor pay the participant?&rdquo; and
        &ldquo;Does the participant pay the sponsor?&rdquo; scored {n(THRESHOLD_ONLY.roleSwapSimilarity, 3)}.
      </p>
      <p>
        So raising the threshold drops good hits before it drops bad ones. In all three embedding setups, the lowest
        threshold that blocked every hard negative was above {n(THRESHOLD_ONLY.safeThresholdAbove, 2)}, and at that
        point the cache reused {pct(THRESHOLD_ONLY.paraphrasesReusedAtSafePct)} of paraphrases. Better calibration
        won&rsquo;t fix this. Embeddings are good at capturing the topic and bad at the small details that change the
        answer.
      </p>
      <p>
        I checked whether this was just one model. I ran the same sweep with <code>mxbai-embed-large</code> and with
        the multilingual <code>bge-m3</code>. Both had every hard-negative category above the paraphrases (
        {OTHER_EMBEDDING_MODELS.map((m, i) => (
          <span key={m.model}>
            {i > 0 ? "; " : ""}
            {n(m.hardNegativeCategoryMeans[0], 3)} to {n(m.hardNegativeCategoryMeans[1], 3)} against{" "}
            {n(m.paraphraseMean, 3)}
          </span>
        ))}
        ), and the threshold that blocked every hard negative reused no paraphrase at all.
      </p>

      <h2>Experiment 2: adding an LLM judge</h2>
      <p>
        The next idea was to let the threshold pick a candidate and ask a small local model if one answer works for
        both questions. With a loose threshold of {n(JUDGE_ON_PAIRS.threshold, 2)}, <code>qwen2.5:7b</code> kept every
        paraphrase and rejected all {n(JUDGE_ON_PAIRS.rejectedGuided)} hard negatives with a guided prompt (
        {n(JUDGE_ON_PAIRS.rejectedPlain)} of {n(PAIRS.hardNegatives)} with a plain one).
      </p>
      <figure className="article-figure">
        <img
          src="/writing/semantic-cache-tradeoff.svg"
          alt="Chart of paraphrases reused against hard negatives accepted. The threshold-only line never reaches the safe corner; threshold plus an LLM judge does."
          width={760}
          height={500}
        />
        <figcaption>Paraphrases reused vs. hard negatives accepted, threshold only and threshold plus a judge.</figcaption>
      </figure>
      <p>
        Two things from this round changed how I evaluated everything after it. First, <code>llama3.2:3b</code> said
        &ldquo;different&rdquo; for every pair. Zero wrong answers, zero savings. If I had only looked at errors, it
        would have looked perfect, so from here on I always report savings and errors together. Second, 0 errors in{" "}
        {n(PAIRS.hardNegatives)} hard negatives still allows a real error rate of about{" "}
        {pct(JUDGE_ON_PAIRS.ruleOfThreePct)} at 95% confidence. A clean result on a small set doesn&rsquo;t guarantee
        much.
      </p>
      <p>
        I also asked each judge twice, with the two questions swapped. If the judge decides on meaning, the order
        shouldn&rsquo;t matter. The 3B judge changed its answer on {n(JUDGE_ON_PAIRS.flippedByOrder.small)} of the{" "}
        {n(PAIRS.total)} pairs, all of them paraphrases. The 7B judge changed on{" "}
        {n(JUDGE_ON_PAIRS.flippedByOrder.large)}, and that pair was its only miss. Requiring both orders to agree fixed
        it, but doubled the calls. In time, at this threshold, the 7B judge only paid off when the answer it replaced
        took more than about {n(JUDGE_ON_PAIRS.breakEvenSeconds.oneOrder[0], 1)} to{" "}
        {n(JUDGE_ON_PAIRS.breakEvenSeconds.oneOrder[1], 1)} seconds to generate, or{" "}
        {n(JUDGE_ON_PAIRS.breakEvenSeconds.bothOrders, 1)} seconds when asked in both orders.
      </p>

      <h2>Track A: real questions against a whole cache</h2>
      <p>
        I wrote my pairs by changing one word, and that&rsquo;s exactly the kind of difference an LLM catches easily.
        So I tried again with real patient questions from the Medical Question Pairs dataset (McCreery et al., KDD
        2020): {n(TRACK_A.questions)} questions, each with a rewrite by a doctor that keeps the intent, and a related
        question that uses similar words but needs a different answer. I put all {n(TRACK_A.questions)} originals in
        the cache. Then {n(TRACK_A.sampledPerKind)} rewrites and {n(TRACK_A.sampledPerKind)} related questions searched
        the whole cache, like they would in production.
      </p>
      <p>Three things changed.</p>
      <p>
        Real questions separate better, but not enough. At a threshold of {n(TRACK_A.wrongAtThreshold.threshold, 2)},
        the cache still gave a wrong answer to {n(TRACK_A.wrongAtThreshold.relatedServedPct[0])} to{" "}
        {pct(TRACK_A.wrongAtThreshold.relatedServedPct[1])} of related questions.
        In the separate pair-by-pair test, a threshold of {n(TRACK_A.onePercent.threshold, 3)} accepted only 1% of
        related questions and reused {pct(TRACK_A.onePercent.rewritesReusedPct, 1)} of rewrites. In the whole-cache test
        the table stops at {n(TRACK_A.wholeCacheMax.threshold, 2)}, where{" "}
        {pct(TRACK_A.wholeCacheMax.relatedWrongPct, 1)} of related questions still got a wrong answer and only{" "}
        {pct(TRACK_A.wholeCacheMax.rewritesRightPct, 1)} of rewrites got the right one.
      </p>
      <p>
        A full cache also brings its own errors. Even without tricky traffic, {pct(TRACK_A.otherOriginal.pct, 1)} of
        rewrites matched a different cached question at thresholds up to {n(TRACK_A.otherOriginal.upTo, 2)}. You
        don&rsquo;t see this when you test pairs one by one.
      </p>
      <p>
        And the judge did much worse. <code>qwen2.5:3b</code> let {pct(TRACK_A.smallJudge.relatedAcceptedPct, 1)} of
        related questions through (it was 0 of {n(PAIRS.hardNegatives)} in Experiment 2) and rejected a third of the
        valid rewrites. A bigger judge, <code>qwen2.5:7b</code>, accepted more of everything instead of getting more
        accurate, and took {n(TRACK_A.largeJudge.secondsPerQuery, 1)} seconds per query on CPU (p95{" "}
        {n(TRACK_A.largeJudge.p95Seconds, 1)} seconds).
      </p>
      <p>
        The comparison that ended up being useful is wrong answers and answers saved per 1,000 queries that have a close
        match in the cache, for different shares of related questions in the traffic:
      </p>
      <div className="article-table">
        <table>
          <thead>
            <tr>
              <th>Policy</th>
              {PER_THOUSAND.relatedSharesPct.map((share) => (
                <th key={share}>{pct(share)} related</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PER_THOUSAND.policies.map((policy) => (
              <tr key={policy.id}>
                <td>
                  {policy.judge === null
                    ? `threshold ${n(policy.threshold, 2)}`
                    : `${n(policy.threshold, 2)} + ${policy.judge} judge`}
                </td>
                {policy.cells.map(([wrong, saved], i) => (
                  <td key={i}>
                    {n(wrong)} / {n(saved)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The 3B judge saves more than a 0.85 threshold, but it also gives more wrong answers, and it adds{" "}
        {n(TRACK_A.smallJudge.secondsPerQuery[0], 1)} to {n(TRACK_A.smallJudge.secondsPerQuery[1], 1)} seconds per
        query on CPU, depending on the run. It&rsquo;s a different point on the same
        curve. Experiment 2 made the judge look better than it is: my one-word hard negatives were easy, and real
        near-misses aren&rsquo;t.
      </p>
      <p>
        From the user&rsquo;s side, what matters is how many of the cache hits they get are wrong. With 25% related
        traffic, that&rsquo;s {pct(WRONG_SHARE_AT_25.threshold085, 1)} for the 0.85 threshold,{" "}
        {pct(WRONG_SHARE_AT_25.judge3b, 1)} for the 3B judge, and {pct(WRONG_SHARE_AT_25.threshold080, 1)} and{" "}
        {pct(WRONG_SHARE_AT_25.judge7b, 1)} for the 0.80 threshold and the 7B judge. With 50% related traffic, every
        policy gets about one hit in ten wrong, or worse.
      </p>
      <p>
        The dataset only labels each question against its own original. So when a query hits a <em>different</em>{" "}
        cached question, there&rsquo;s no label saying if the answer is right. I labeled those hits by hand. For each
        one I asked if the answer to the cached question would answer the query. Of the {n(HAND_LABELS.pairs)} pairs,{" "}
        {n(HAND_LABELS.labeled)} got a label and {n(HAND_LABELS.unknown)} stayed unknown, so the numbers that depend on
        them are ranges. Most of them were wrong answers. At {n(HAND_LABELS.threshold, 2)}, related questions got a
        wrong answer {n(HAND_LABELS.relatedWrongPct.labeled[0], 1)} to {pct(HAND_LABELS.relatedWrongPct.labeled[1], 1)}{" "}
        of the time, against {pct(HAND_LABELS.relatedWrongPct.allWrong, 1)} when I counted all of them as wrong. The
        labels lower the wrong-answer numbers by 1 to {n(HAND_LABELS.maxDropPoints)} points and don&rsquo;t change any
        conclusion. The table and the shares above still count every one of these hits as wrong, so read them as an
        upper bound.
      </p>

      <h2>A model trained for the task didn&rsquo;t help</h2>
      <p>
        The obvious question is why use an LLM at all, if there are models trained to tell whether two questions mean
        the same thing. They should be better and much cheaper. I tested one, a cross-encoder trained on duplicate
        questions (<code>{CROSS_ENCODER.model}</code>). On my hand-written pairs it did worse than every judge that
        worked: at a score threshold of {n(CROSS_ENCODER.onPairs.threshold, 2)} it reused{" "}
        {pct(CROSS_ENCODER.onPairs.paraphrasesReusedPct)} of paraphrases and still accepted{" "}
        {pct(CROSS_ENCODER.onPairs.hardNegativesAcceptedPct)} of hard negatives. On the real questions, compared pair by
        pair with the plain similarity threshold at the same share of related questions accepted, it reused fewer
        rewrites:
      </p>
      <div className="article-table">
        <table>
          <thead>
            <tr>
              <th>Policy</th>
              <th>Related accepted</th>
              <th>Rewrites reused</th>
            </tr>
          </thead>
          <tbody>
            {CROSS_ENCODER.matched.map((row) => (
              <tr key={row.id}>
                <td>
                  {row.cosine ? "similarity threshold" : "cross-encoder"} {n(row.threshold, 2)}
                </td>
                <td>{pct(row.relatedAcceptedPct, 1)}</td>
                <td>{pct(row.rewritesReusedPct, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        It&rsquo;s cheap, about {n(CROSS_ENCODER.millisecondsPerPair)} milliseconds per pair on CPU, but it did worse
        than the threshold it was supposed to beat. This is one model, trained on general questions and tested on
        medical ones, so it doesn&rsquo;t prove that no model like it would work. What it shows is that picking a model
        trained for equivalence doesn&rsquo;t solve the problem by itself. You still have to measure it on your own
        questions.
      </p>

      <h2>What I would do when designing a semantic cache</h2>
      <ul className="article-list">
        <li>
          First decide how many wrong answers you can live with, say 1 in 1,000 queries. Then pick the policy that saves
          the most without going over that. The usual 0.75 default doesn&rsquo;t answer either question.
        </li>
        <li>
          Test against the whole cache, with real near-misses. Pair tests miss collisions with other cached questions,
          and hand-written negatives make any judge look good.
        </li>
        <li>
          Report savings and errors together, for different traffic mixes. The right policy depends on how often
          related-but-different questions show up, and only production traffic tells you that.
        </li>
        <li>
          Fail closed. Use embeddings to find candidates, and don&rsquo;t let them decide on their own that two
          questions are the same. When it&rsquo;s unclear, call the model.
        </li>
        <li>
          The same question isn&rsquo;t always the same answer. A cached answer can be stale, or belong to a user with
          other permissions, another document version or another conversation. An embedding sees none of that, so it
          has to go in the cache key or in the reuse decision. I didn&rsquo;t test this here.
        </li>
        <li>
          A judge adds latency on most hits, and with small models it doesn&rsquo;t clearly beat a stricter threshold.
          It&rsquo;s worth it only when the answer it saves is expensive to generate.
        </li>
      </ul>

      <h2>Limitations</h2>
      <p>
        One domain, one language, short questions and small samples: 5 pairs per hard-negative category in Experiments
        1 and 2, and {n(TRACK_A.sampledPerKind)} + {n(TRACK_A.sampledPerKind)} queries in Track A. The labels are human
        judgment. I only judged both orders on the hand-written pairs; Track A still judges one. Frontier models may
        judge better, at a much higher price per check.
      </p>
      <p>
        The judges ran on free CPU runners, and latency there isn&rsquo;t stable. The same 3B judge took{" "}
        {n(JUDGE_ON_PAIRS.latencyBetweenRuns[0], 1)} seconds per call in one run and{" "}
        {n(JUDGE_ON_PAIRS.latencyBetweenRuns[1], 1)} in the next, so treat the latencies and break-even times as orders
        of magnitude. On a GPU they would be much lower, and I didn&rsquo;t measure that. One verdict from that judge
        also changed between the two runs, at temperature 0. On a small set, one pair can move a result.
      </p>
      <p>
        I tested the cross-encoder pair by pair, not against the whole cache, and only one of them. A cross-encoder
        trained on questions from the same domain, and a check for entailment in both directions, are still untested.
      </p>
      <p>
        The code, data and raw results are on <a href={REPO}>GitHub</a>. Every number above comes from runs that GitHub
        Actions committed there.
      </p>
    </>
  );
}
