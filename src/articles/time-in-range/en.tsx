import { formatter } from "@/lib/format";
import { BASIS, FORECAST, HOURLY, LAST_120_DAYS, MODEL, NARROW_EXCESS, REPO, REPORT, SURROGATES, VOLATILITY } from "./data";

const { n, pct } = formatter("en");
/** "1.15 (1.09–1.23)": a median with its 10th to 90th percentile. */
const band = ([median, low, high]: readonly [number, number, number]) => (
  <>
    {n(median, 2)} ({n(low, 2)}&ndash;{n(high, 2)})
  </>
);
const [narrow, , , wide] = HOURLY.rows;

export function TimeInRangeEn() {
  return (
    <>
      <p className="article-lead">
        In a concentrated-liquidity pool you pick a price range. While the price is inside it, the position earns fees.
        When the price leaves, it stops earning. Then you have to move the range, and moving it costs money. So how long
        a range lasts is one of the numbers that decide if a narrow range pays off. The other one is the fee rate while
        it&rsquo;s in range. I tested the textbook formula for this time against two years of public prices. It was
        wrong, and how wrong depended on the width of the range. But a big part of the error I saw at first came from
        the way I was measuring.
      </p>

      <h2>The formula</h2>
      <p>
        Say the log of the price moves like a random walk, with volatility &sigma; and no drift. A position opened at
        the centre of a range of log half-width h should then stay in range for E[T] = h&sup2; / &sigma;&sup2; on
        average. Cut the width in half and the expected time in range drops to a quarter. The daily cost of re-centring
        is roughly the cost of one exit divided by E[T]. So, as a first approximation, an error in E[T] is an error of
        the same size in what it costs to run a range.
      </p>
      <p>
        The model also gives the full distribution of T, and not just its mean. Measured in units of E[T], it&rsquo;s
        the same for every width and every &sigma;. The median is {n(MODEL.median, 3)}. About{" "}
        {pct(MODEL.exitedByQuarterPct)} of positions should be out by a quarter of E[T], and about{" "}
        {pct(MODEL.exitedByTwicePct)} by twice E[T]. This is what makes the model testable. Ranges of different widths,
        opened when volatility was high or low, should all fall on the same curve.
      </p>

      <h2>The test</h2>
      <p>I used public prices and synthetic positions, so anyone can run it again.</p>
      <ul className="article-list">
        <li>
          Prices: Coinbase public candles for BTC-USD and SOL-USD, divided to get SOL per BTC, from November 2024 to
          November 2026. Hourly closes for the two years. Minute closes for the last 120 days.
        </li>
        <li>
          Positions: one a day, centred on the price, at &plusmn;1%, &plusmn;2%, &plusmn;4% and &plusmn;8%. I followed
          each one until the first close at or past one of the bounds.
        </li>
        <li>
          Volatility: only what was known when the position opened. It comes from the daily closes of the previous 30
          days, or from the samples of the previous 7 days.
        </li>
        <li>
          Censoring: at each horizon, I only count positions I watched for at least that long, whether they exited or
          not.
        </li>
      </ul>

      <h2>First result: a lot of the error came from how often I checked the price</h2>
      <p>
        On hourly closes, narrow ranges lasted much longer than predicted. At &plusmn;1% the median was{" "}
        {n(narrow.raw, 2)} times E[T], against {n(MODEL.median, 3)}. I thought I had found something about the market.
        A big part of it was about the data. If you only look at the price once an hour, it can leave the range and
        come back between two checks. You only see the exit when a close lands outside. How big that error is depends on
        how far the price usually moves between checks, compared with the width of the range. So narrow ranges get the
        worst of it.
      </p>
      <p>
        People who price barrier options know this problem, and there&rsquo;s a known correction. A price checked every
        &Delta;t behaves like one checked all the time, but against a barrier about {n(MODEL.barrierShift, 2)} &middot;
        &sigma; &middot; &radic;&Delta;t further away (Broadie, Glasserman and Kou, 1997). With it, the &plusmn;1%
        median goes from {n(narrow.raw, 2)} to {n(narrow.corrected, 2)}. The correction assumes the price moves little
        between checks, compared with the width of the range. For &plusmn;1% on hourly data that barely holds. There,
        minute data is better evidence. Over the last 120 days, with volatility from the previous 30 days, the &plusmn;1%
        median was {n(LAST_120_DAYS.sigma30.minute, 2)} on minute closes and {n(LAST_120_DAYS.sigma30.hourly, 2)} on
        hourly closes of the same days. With volatility from the previous 7 days it goes the other way (
        {n(LAST_120_DAYS.sigma7.minute, 2)} on minute closes, {n(LAST_120_DAYS.sigma7.hourly, 2)} on hourly). My guess is
        that this estimator uses minute returns in one case and hourly returns in the other. I haven&rsquo;t tested it.
        Either way, it&rsquo;s one more reason not to rely on any single number here.
      </p>
      <div className="article-table">
        <table>
          <thead>
            <tr>
              <th>Range</th>
              <th>Hourly, raw</th>
              <th>Hourly, corrected</th>
              <th>Model</th>
            </tr>
          </thead>
          <tbody>
            {HOURLY.rows.map((row) => (
              <tr key={row.widthPct}>
                <td>&plusmn;{pct(row.widthPct)}</td>
                <td>{n(row.raw, 2)}</td>
                <td>{n(row.corrected, 2)}</td>
                <td>{n(MODEL.median, 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Median time in range as a multiple of E[T], two years of hourly closes, volatility from the 30 days before
        opening, {n(HOURLY.positionsPerWidth)} positions per width.
      </p>

      <h2>What&rsquo;s left after the correction</h2>
      <p>
        The error still depends on the width. Even with the measurement fixed, a &plusmn;1% range lasts{" "}
        {n(NARROW_EXCESS[0], 1)} to {n(NARROW_EXCESS[1], 1)} times longer than the model says at the median, with
        volatility from the previous 30 days. At &plusmn;8% the median came out on time or a bit early. But the next
        section shows that this difference is inside the noise of the method itself.
      </p>

      <h2>Second result: a random walk doesn&rsquo;t reproduce it</h2>
      <p>
        To understand why narrow ranges last too long, I rebuilt the two years of prices in three ways. Then I ran the
        study again on each one, forty times, with different random seeds:
      </p>
      <ul className="article-list">
        <li>
          Random signs: every hourly move keeps its size and its place in time, but goes up or down at random. Large
          moves still come in bursts. Any tendency to reverse or to trend is gone.
        </li>
        <li>Shuffled moves: the same hourly moves in random order. The sizes stay. The bursts don&rsquo;t.</li>
        <li>A Gaussian random walk with the same average volatility. This is exactly what the model assumes.</li>
      </ul>
      <div className="article-table">
        <table>
          <thead>
            <tr>
              <th>Path</th>
              <th>&plusmn;1%</th>
              <th>&plusmn;8%</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Real prices</td>
              <td>{n(SURROGATES.real.narrow, 2)}</td>
              <td>{n(SURROGATES.real.wide, 2)}</td>
            </tr>
            <tr>
              <td>Signs randomised</td>
              <td>{band(SURROGATES.signs.narrow)}</td>
              <td>{band(SURROGATES.signs.wide)}</td>
            </tr>
            <tr>
              <td>Moves shuffled</td>
              <td>{band(SURROGATES.shuffled.narrow)}</td>
              <td>{band(SURROGATES.shuffled.wide)}</td>
            </tr>
            <tr>
              <td>Gaussian walk</td>
              <td>{band(SURROGATES.gaussian.narrow)}</td>
              <td>{band(SURROGATES.gaussian.wide)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Median time in range as a multiple of E[T], corrected for hourly checks, with volatility estimated again on each
        path the same way. For the rebuilt paths: the median of forty runs, with the 10th to 90th percentile in
        brackets.
      </p>
      <p>
        At &plusmn;1%, the Gaussian walk lands near the model. The real prices don&rsquo;t. The paths that keep the real
        sizes of the moves get close: shuffled, they give {n(SURROGATES.shuffled.narrow[0], 2)}. With random signs,{" "}
        {n(SURROGATES.signs.narrow[0], 2)} (or {n(SURROGATES.signsWithRealVolatility, 2)} when the rebuilt paths use the
        volatility the real prices had on each date). Shuffling keeps how big the moves are. Random signs also keep when
        the big ones happen. These runs don&rsquo;t tell me which of the two matters more, or if the direction of the
        moves adds anything. The ranges overlap, and at &plusmn;2% or on minute data the answer changes with how I
        estimate volatility on the rebuilt paths. What I think is going on, without having tested it directly: most
        hours are calmer than the average volatility suggests. A narrow range opened in a calm hour lasts much longer
        than the formula says.
      </p>
      <p>
        At &plusmn;8%, the Gaussian walk&rsquo;s own median goes from {n(SURROGATES.gaussian.wide[1], 2)} to{" "}
        {n(SURROGATES.gaussian.wide[2], 2)}, depending on the seed. That covers both the model&rsquo;s{" "}
        {n(MODEL.median, 3)} and the {n(SURROGATES.real.wide, 2)} on real prices. So at that width the median says
        nothing against the model. The tails do. On real prices, {pct(SURROGATES.wideTails.realEarlyPct)} of &plusmn;8%
        ranges were out within a quarter of E[T], and {pct(SURROGATES.wideTails.realLatePct)} were still in at twice
        E[T]. On the Gaussian walk it was about {pct(SURROGATES.wideTails.gaussianPct)} for each. The slow ones fit with
        bursts of volatility. But the shuffled paths, which have no bursts, get close too. I haven&rsquo;t found what
        causes the extra early exits.
      </p>
      <p>
        These ranges show how noisy the method is on the same two years of prices. They don&rsquo;t say how the market
        will behave from here.
      </p>

      <h2>Third result: both volatility windows miss, each in a different situation</h2>
      <p>
        I expected the 30-day window to lag behind the market and the 7-day window to do better. It didn&rsquo;t work
        out that way. On the same opening dates, over the two years of hourly data, both gave the same medians within{" "}
        {n(VOLATILITY.mediansWithin, 2)}. As forecasts of next week&rsquo;s volatility, both miss by a factor of about{" "}
        {n(VOLATILITY.missFactor, 1)} in either direction (root mean square, with both windows measured from hourly
        moves). That&rsquo;s about a factor of two in E[T]. After volatility goes up, the 7-day window overshoots the next
        week by about {pct(VOLATILITY.shortWindowOvershootPct)}, and the 30-day window is close. Part of that is
        probably a noisy estimate coming back down after a jump. I haven&rsquo;t tested it. After volatility goes down,
        it&rsquo;s the 30-day window that overshoots, by about {pct(VOLATILITY.longWindowOvershootPct)}. Averaging the
        two on a log scale had a slightly smaller error overall. But the weeks I forecast overlap, and I wouldn&rsquo;t
        read anything into a difference that small.
      </p>

      <h2>Fourth result: quantiles from past data forecast better than the model&rsquo;s</h2>
      <p>
        If I can&rsquo;t trust the formula&rsquo;s distribution, what do I use instead? I split the two years in time. On
        one half I measured how long ranges lasted, as a multiple of E[T]. Then I used those quantiles to forecast the
        other half, both ways. Out of sample, the model&rsquo;s own quantiles were off. At &plusmn;1%, only{" "}
        {n(FORECAST.exitedByModelMedianPct[0])} to {pct(FORECAST.exitedByModelMedianPct[1])} of positions had exited by
        the model&rsquo;s median, and {n(FORECAST.exitedByModelP90Pct[0])} to {pct(FORECAST.exitedByModelP90Pct[1])} by
        its 90th percentile. The quantiles measured on the other half came within five percentage points of the 10%, 50%
        and 90% targets, from &plusmn;1% to &plusmn;4%. At &plusmn;8% the 90th percentile missed both ways.
      </p>
      <p>
        In practice: keep E[T] as the unit, but take the multiple from past data and not from the model&rsquo;s
        distribution. This is one pair over two years, split in two, for positions opened at the centre of their range.
        And it doesn&rsquo;t say anything about fees.
      </p>

      <h2>What I wouldn&rsquo;t conclude from this</h2>
      <ul className="article-list">
        <li>
          Positions opened on consecutive days overlap in time, so they aren&rsquo;t independent. That&rsquo;s why I
          don&rsquo;t report confidence intervals, and differences of a few hundredths mean nothing.
        </li>
        <li>
          This is one pair, on one exchange. A pool&rsquo;s price can be different from the exchange price, especially
          over minutes. The project now compares the two using its own hourly snapshots of the public pools. On the
          first reading, the deepest pool was {n(BASIS.deepestPoolBp, 1)} basis points above the exchange price. Part of
          that comes from the lag of up to a minute between them. Thin pools of the same pair were up to{" "}
          {n(BASIS.thinPoolsUpToBp)} basis points away. One reading doesn&rsquo;t show how that gap moves over time, and
          that&rsquo;s what would change exit times. That takes weeks of snapshots.
        </li>
        <li>
          The results depend on the period. At &plusmn;8% the corrected median was {n(wide.corrected, 2)} over two years
          and {n(LAST_120_DAYS.wideCorrected, 2)} over the last 120 days. On the 120 days of minute data, the Gaussian
          walk&rsquo;s own &plusmn;1% median went from {n(LAST_120_DAYS.gaussianNarrow[0], 2)} to{" "}
          {n(LAST_120_DAYS.gaussianNarrow[1], 2)}, depending on the seed (10th to 90th percentile). So I don&rsquo;t draw
          conclusions from the shorter window alone.
        </li>
        <li>
          Fees aren&rsquo;t part of this. I still haven&rsquo;t checked if fees in range scale with &sigma; / h. That
          would make the width cancel out of the economics. At first I thought checking it needed liquidity by price
          level over time. It doesn&rsquo;t. The fees of a position centred in its range come from the pool&rsquo;s
          cumulative fee growth alone. The project has been taking hourly snapshots of the public pools since 27
          November 2026. That study is waiting for enough data.
        </li>
      </ul>

      <h2>How it&rsquo;s built</h2>
      <p>
        The study is part of a TypeScript project for analysing concentrated-liquidity positions. The exit-time
        distribution and the correction are tested against values computed separately in Python, and against seeded
        Monte Carlo simulations. A separate Python script, outside the repository, got the same medians to two decimals.
        Raw prices are cached locally and never committed. Everything in the repository is synthetic or public, so the
        whole result can be run again from it.
      </p>
      <p>
        When a model and the data disagree, check the measurement before blaming the model. That&rsquo;s an old lesson,
        and it held here. The measurement explained a big part of the gap. And what was left turned out to be more
        interesting than what I started with.
      </p>
      <p>
        The code, tests and full tables are on{" "}
        <a href={REPO} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        . The method and every table are in the{" "}
        <a href={REPORT} target="_blank" rel="noopener noreferrer">
          research report
        </a>
        .
      </p>
    </>
  );
}
