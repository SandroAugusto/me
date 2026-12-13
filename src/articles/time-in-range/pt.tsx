import { formatter } from "@/lib/format";
import { BASIS, FORECAST, HOURLY, LAST_120_DAYS, MODEL, NARROW_EXCESS, REPO, REPORT, SURROGATES, VOLATILITY } from "./data";

const { n, pct } = formatter("pt");
/** "1,15 (1,09–1,23)": mediana com o intervalo do 10º ao 90º percentil. */
const band = ([median, low, high]: readonly [number, number, number]) => (
  <>
    {n(median, 2)} ({n(low, 2)}&ndash;{n(high, 2)})
  </>
);
const [narrow, , , wide] = HOURLY.rows;

export function TimeInRangePt() {
  return (
    <>
      <p className="article-lead">
        Numa pool de liquidez concentrada, você escolhe uma faixa de preço. Enquanto o preço está dentro dela, a posição
        rende taxas. Quando o preço sai, para de render. Aí você precisa mover a faixa, e mover custa dinheiro. Por
        isso, quanto tempo a faixa dura é um dos números que decidem se uma faixa estreita compensa. O outro é a taxa
        que ela rende enquanto está dentro. Testei a fórmula de livro-texto desse tempo contra dois anos de preços
        públicos. Ela errou, e o tamanho do erro dependia da largura da faixa. Boa parte do erro que vi no começo, no
        entanto, vinha do meu jeito de medir.
      </p>

      <h2>A fórmula</h2>
      <p>
        Suponha que o logaritmo do preço se mova como um passeio aleatório, com volatilidade &sigma; e sem tendência.
        Uma posição aberta no centro de uma faixa de meia-largura logarítmica h deveria ficar dentro, em média, por E[T]
        = h&sup2; / &sigma;&sup2;. Corte a largura pela metade e o tempo esperado cai para um quarto. O custo diário de
        recentralizar é mais ou menos o custo de uma saída dividido por E[T]. Ou seja, numa primeira aproximação, um
        erro em E[T] é um erro do mesmo tamanho no custo de manter a faixa.
      </p>
      <p>
        O modelo também dá a distribuição inteira de T, e não só a média. Medida em unidades de E[T], ela é igual para
        qualquer largura e qualquer &sigma;. A mediana é {n(MODEL.median, 3)}. Cerca de {pct(MODEL.exitedByQuarterPct)}{" "}
        das posições deveriam sair até um quarto de E[T], e cerca de {pct(MODEL.exitedByTwicePct)} até duas vezes E[T].
        É isso que deixa o modelo testável. Faixas de larguras diferentes, abertas com volatilidade alta ou baixa,
        deveriam cair todas na mesma curva.
      </p>

      <h2>O teste</h2>
      <p>Usei preços públicos e posições sintéticas. Assim qualquer pessoa consegue rodar de novo.</p>
      <ul className="article-list">
        <li>
          Preços: candles públicos da Coinbase para BTC-USD e SOL-USD, divididos para dar SOL por BTC, de novembro de
          2024 a novembro de 2026. Fechamentos horários nos dois anos. Fechamentos por minuto nos últimos 120 dias.
        </li>
        <li>
          Posições: uma por dia, centrada no preço, com &plusmn;1%, &plusmn;2%, &plusmn;4% e &plusmn;8%. Cada uma foi
          acompanhada até o primeiro fechamento num dos limites ou além.
        </li>
        <li>
          Volatilidade: só o que se sabia na abertura. Vem dos fechamentos diários dos 30 dias anteriores ou das
          amostras dos 7 dias anteriores.
        </li>
        <li>
          Censura: em cada horizonte, só conto as posições que acompanhei por pelo menos esse tempo, tenham saído ou
          não.
        </li>
      </ul>

      <h2>Primeiro resultado: boa parte do erro vinha de quantas vezes eu olhava o preço</h2>
      <p>
        Nos fechamentos horários, as faixas estreitas duraram bem mais que o previsto. Com &plusmn;1%, a mediana foi{" "}
        {n(narrow.raw, 2)} vezes E[T], contra {n(MODEL.median, 3)}. Achei que tinha descoberto algo sobre o mercado.
        Boa parte era sobre os dados. Olhando o preço uma vez por hora, ele pode sair da faixa e voltar entre duas
        olhadas. Você só vê a saída quando um fechamento cai fora. O tamanho desse erro depende de quanto o preço anda
        entre uma olhada e outra, comparado com a largura da faixa. Então as faixas estreitas são as mais afetadas.
      </p>
      <p>
        Quem precifica opção com barreira conhece esse problema. E existe uma correção conhecida. Um preço conferido a
        cada &Delta;t se comporta como um preço acompanhado o tempo todo, só que contra uma barreira cerca de{" "}
        {n(MODEL.barrierShift, 2)} &middot; &sigma; &middot; &radic;&Delta;t mais longe (Broadie, Glasserman e Kou,
        1997). Com a correção, a mediana de &plusmn;1% vai de {n(narrow.raw, 2)} para {n(narrow.corrected, 2)}. Só que
        ela supõe que o preço anda pouco entre conferências, comparado com a largura da faixa. Para &plusmn;1% em dados
        horários, isso mal vale. Ali, a evidência melhor são os dados por minuto. Nos últimos 120 dias, com a
        volatilidade dos 30 dias anteriores, a mediana de &plusmn;1% foi {n(LAST_120_DAYS.sigma30.minute, 2)} nos
        fechamentos por minuto e {n(LAST_120_DAYS.sigma30.hourly, 2)} nos horários dos mesmos dias. Com a volatilidade
        dos 7 dias anteriores, acontece o contrário ({n(LAST_120_DAYS.sigma7.minute, 2)} por minuto,{" "}
        {n(LAST_120_DAYS.sigma7.hourly, 2)} por hora). Meu palpite é que esse estimador usa retornos por minuto num caso
        e horários no outro. Não testei. De todo modo, é mais um motivo para não confiar em nenhum número isolado aqui.
      </p>
      <div className="article-table">
        <table>
          <thead>
            <tr>
              <th>Faixa</th>
              <th>Horário, bruto</th>
              <th>Horário, corrigido</th>
              <th>Modelo</th>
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
        Mediana do tempo dentro da faixa como múltiplo de E[T], dois anos de fechamentos horários, volatilidade dos 30
        dias anteriores à abertura, {n(HOURLY.positionsPerWidth)} posições por largura.
      </p>

      <h2>O que sobra depois da correção</h2>
      <p>
        O erro continua dependendo da largura. Mesmo com a medição corrigida, uma faixa de &plusmn;1% dura de{" "}
        {n(NARROW_EXCESS[0], 1)} a {n(NARROW_EXCESS[1], 1)} vezes mais do que o modelo diz, na mediana, com a
        volatilidade dos 30 dias anteriores. Com &plusmn;8%, a mediana saiu no tempo previsto ou um pouco antes. Mas a
        próxima seção mostra que essa diferença está dentro do ruído do próprio método.
      </p>

      <h2>Segundo resultado: um passeio aleatório não reproduz isso</h2>
      <p>
        Para entender por que as faixas estreitas duram demais, reconstruí os dois anos de preços de três jeitos. Rodei
        o estudo de novo em cada um, quarenta vezes, com sementes aleatórias diferentes:
      </p>
      <ul className="article-list">
        <li>
          Sinais aleatórios: cada movimento horário mantém o tamanho e o lugar no tempo, mas sobe ou desce ao acaso. Os
          movimentos grandes continuam vindo em rajadas. A tendência a reverter ou a seguir some.
        </li>
        <li>Movimentos embaralhados: os mesmos movimentos horários, em ordem aleatória. Os tamanhos ficam. As rajadas, não.</li>
        <li>Um passeio aleatório gaussiano com a mesma volatilidade média. É exatamente o que o modelo supõe.</li>
      </ul>
      <div className="article-table">
        <table>
          <thead>
            <tr>
              <th>Trajetória</th>
              <th>&plusmn;1%</th>
              <th>&plusmn;8%</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Preços reais</td>
              <td>{n(SURROGATES.real.narrow, 2)}</td>
              <td>{n(SURROGATES.real.wide, 2)}</td>
            </tr>
            <tr>
              <td>Sinais aleatorizados</td>
              <td>{band(SURROGATES.signs.narrow)}</td>
              <td>{band(SURROGATES.signs.wide)}</td>
            </tr>
            <tr>
              <td>Movimentos embaralhados</td>
              <td>{band(SURROGATES.shuffled.narrow)}</td>
              <td>{band(SURROGATES.shuffled.wide)}</td>
            </tr>
            <tr>
              <td>Passeio gaussiano</td>
              <td>{band(SURROGATES.gaussian.narrow)}</td>
              <td>{band(SURROGATES.gaussian.wide)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Mediana do tempo dentro da faixa como múltiplo de E[T], corrigida para conferências horárias, com a
        volatilidade estimada de novo em cada trajetória, do mesmo jeito. Para as trajetórias reconstruídas: a mediana
        de quarenta execuções, com o intervalo do 10º ao 90º percentil entre parênteses.
      </p>
      <p>
        Com &plusmn;1%, o passeio gaussiano cai perto do modelo. Os preços reais, não. As trajetórias que mantêm o
        tamanho real dos movimentos chegam perto: embaralhadas, dão {n(SURROGATES.shuffled.narrow[0], 2)}. Com sinais
        aleatórios, {n(SURROGATES.signs.narrow[0], 2)} (ou {n(SURROGATES.signsWithRealVolatility, 2)} quando as
        trajetórias usam a volatilidade que os preços reais tinham em cada data). Embaralhar mantém o tamanho dos
        movimentos. Sinais aleatórios mantêm também a hora em que os grandes acontecem. Essas execuções não dizem qual
        dos dois pesa mais. Nem se a direção dos movimentos acrescenta algo. Os intervalos se sobrepõem, e com &plusmn;2%
        ou em dados por minuto a resposta muda conforme eu estimo a volatilidade. O que eu acho, sem ter testado
        diretamente: a maioria das horas é mais calma do que a volatilidade média sugere. Uma faixa estreita aberta numa
        hora calma dura muito mais do que a fórmula diz.
      </p>
      <p>
        Com &plusmn;8%, a mediana do próprio passeio gaussiano vai de {n(SURROGATES.gaussian.wide[1], 2)} a{" "}
        {n(SURROGATES.gaussian.wide[2], 2)}, conforme a semente. Isso cobre o {n(MODEL.median, 3)} do modelo e também
        o {n(SURROGATES.real.wide, 2)} dos preços reais. Então, nessa largura, a mediana não diz nada contra o modelo.
        As caudas dizem. Nos preços reais, {pct(SURROGATES.wideTails.realEarlyPct)} das faixas de &plusmn;8% saíram até
        um quarto de E[T], e {pct(SURROGATES.wideTails.realLatePct)} ainda estavam dentro em duas vezes E[T]. No passeio
        gaussiano, foram cerca de {pct(SURROGATES.wideTails.gaussianPct)} em cada caso. As lentas batem com rajadas de
        volatilidade. Mas as trajetórias embaralhadas, que não têm rajada, também chegam perto. Não descobri o que causa
        as saídas precoces a mais.
      </p>
      <p>
        Esses intervalos mostram o ruído do método nos mesmos dois anos de preços. Não dizem nada sobre como o mercado
        vai se comportar daqui para a frente.
      </p>

      <h2>Terceiro resultado: as duas janelas de volatilidade erram, cada uma numa situação</h2>
      <p>
        Eu esperava que a janela de 30 dias ficasse atrasada em relação ao mercado e que a de 7 dias fosse melhor. Não
        foi bem assim. Nas mesmas datas de abertura, nos dois anos de dados horários, as duas deram as mesmas medianas,
        com diferença de até {n(VOLATILITY.mediansWithin, 2)}. Como previsão da volatilidade da semana seguinte, as duas
        erram por um fator de cerca de {n(VOLATILITY.missFactor, 1)}, para cima ou para baixo (raiz do erro quadrático
        médio, com as duas janelas medidas a partir de movimentos horários). Isso dá mais ou menos um fator de dois em
        E[T]. Depois que a volatilidade sobe, a janela de 7 dias superestima a semana seguinte em cerca de{" "}
        {pct(VOLATILITY.shortWindowOvershootPct)}, e a de 30 dias fica perto. Parte disso deve ser uma estimativa
        ruidosa voltando ao normal depois de um salto. Não testei. Depois que a volatilidade cai, é a janela de 30 dias
        que superestima, em cerca de {pct(VOLATILITY.longWindowOvershootPct)}. A média das duas em escala logarítmica
        errou um pouco menos no geral. Só que as semanas previstas se sobrepõem, e eu não tiraria nada de uma diferença
        tão pequena.
      </p>

      <h2>Quarto resultado: quantis de dados passados preveem melhor que os do modelo</h2>
      <p>
        Se não dá para confiar na distribuição da fórmula, o que usar no lugar? Dividi os dois anos no tempo. Numa
        metade, medi quanto as faixas duraram, como múltiplo de E[T]. Usei esses quantis para prever a outra metade, nos
        dois sentidos. Fora da amostra, os quantis do modelo erraram. Com &plusmn;1%, só{" "}
        {n(FORECAST.exitedByModelMedianPct[0])} a {pct(FORECAST.exitedByModelMedianPct[1])} das posições tinham saído
        até a mediana do modelo, e {n(FORECAST.exitedByModelP90Pct[0])} a {pct(FORECAST.exitedByModelP90Pct[1])} até o
        90º percentil. Os quantis medidos na outra metade ficaram a até cinco pontos percentuais dos alvos de 10%, 50% e
        90%, de &plusmn;1% a &plusmn;4%. Com &plusmn;8%, o 90º percentil errou nos dois sentidos.
      </p>
      <p>
        Na prática: mantenha E[T] como unidade, mas tire o múltiplo de dados passados, e não da distribuição do modelo.
        Isso vale para um par, em dois anos divididos em dois, para posições abertas no centro da faixa. E não diz nada
        sobre taxas.
      </p>

      <h2>O que eu não concluiria a partir disso</h2>
      <ul className="article-list">
        <li>
          Posições abertas em dias seguidos se sobrepõem no tempo. Não são independentes. Por isso não reporto intervalo
          de confiança, e diferença de poucos centésimos não significa nada.
        </li>
        <li>
          É um par, numa exchange. O preço de uma pool pode ser diferente do preço da exchange, principalmente na escala
          de minutos. O projeto agora compara os dois com os próprios snapshots horários das pools públicas. Na primeira
          leitura, a pool mais profunda estava {n(BASIS.deepestPoolBp, 1)} pontos-base acima do preço da exchange. Parte
          disso vem da defasagem de até um minuto entre os dois. Já as pools rasas do mesmo par estavam a até{" "}
          {n(BASIS.thinPoolsUpToBp)} pontos-base de distância. Uma leitura não mostra como essa diferença varia com o
          tempo, que é o que mudaria os tempos de saída. Para isso, são precisas semanas de snapshots.
        </li>
        <li>
          Os resultados dependem do período. Com &plusmn;8%, a mediana corrigida foi {n(wide.corrected, 2)} em dois anos
          e {n(LAST_120_DAYS.wideCorrected, 2)} nos últimos 120 dias. Nos 120 dias de dados por minuto, a mediana de
          &plusmn;1% do próprio passeio gaussiano foi de {n(LAST_120_DAYS.gaussianNarrow[0], 2)} a{" "}
          {n(LAST_120_DAYS.gaussianNarrow[1], 2)}, conforme a semente (10º ao 90º percentil). Então não tiro conclusão
          só da janela mais curta.
        </li>
        <li>
          Taxas não entram aqui. Ainda não verifiquei se as taxas dentro da faixa escalam com &sigma; / h. É isso que
          faria a largura se cancelar na conta. No começo, achei que precisava da liquidez por nível de preço ao longo do
          tempo. Não precisa. As taxas de uma posição centrada na faixa saem só do crescimento acumulado de taxas da
          pool. O projeto coleta snapshots horários das pools públicas desde 27 de novembro de 2026. Esse estudo está
          esperando dados suficientes.
        </li>
      </ul>

      <h2>Como foi construído</h2>
      <p>
        O estudo faz parte de um projeto em TypeScript para analisar posições de liquidez concentrada. A distribuição
        do tempo de saída e a correção são testadas contra valores calculados à parte em Python e contra simulações de
        Monte Carlo com semente fixa. Um script Python separado, fora do repositório, chegou às mesmas medianas com
        duas casas decimais. Os preços brutos ficam em cache local e nunca vão para o repositório. Tudo o que está lá é
        sintético ou público. Dá para refazer o resultado inteiro a partir do repositório.
      </p>
      <p>
        Quando o modelo e os dados discordam, confira a medição antes de culpar o modelo. É uma lição antiga. Aqui ela
        valeu: a medição explicou boa parte da diferença. E o que sobrou foi mais interessante do que o que eu tinha no
        começo.
      </p>
      <p>
        O código, os testes e as tabelas completas estão no{" "}
        <a href={REPO} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        . O método e todas as tabelas estão no{" "}
        <a href={REPORT} target="_blank" rel="noopener noreferrer">
          relatório de pesquisa
        </a>{" "}
        (em inglês).
      </p>
    </>
  );
}
