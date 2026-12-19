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

const { n, pct } = formatter("pt");

export function SemanticCachePt() {
  return (
    <>
      <p className="article-lead">
        Um cache semântico reaproveita uma resposta antiga de um LLM quando chega uma pergunta parecida com outra que
        ele já viu. Eu queria saber quantas vezes esse &ldquo;parecida&rdquo; devolve a resposta de outra pergunta. Nas
        configurações que testei, nenhum limiar de similaridade deixou o cache seguro sem perder a maior parte da
        economia. Tentei também um juiz LLM. Ele pareceu perfeito no meu conjunto de teste. Em perguntas reais, foi bem
        pior.
      </p>

      <h2>Por que isso importa</h2>
      <p>
        Cache semântico é um padrão comum em gateways de LLM, junto com roteamento de modelos e limiares de confiança.
        Acerto de cache é uma chamada ao modelo a menos. Erro de cache custa uma chamada. O problema é o falso acerto: o
        usuário recebe uma resposta segura e bem escrita para uma pergunta que ele não fez. Em ensaios clínicos,
        &ldquo;quais são os critérios de inclusão?&rdquo; e &ldquo;quais são os critérios de exclusão?&rdquo; nunca
        podem receber a mesma resposta.
      </p>
      <p>
        Minha hipótese era esta. Perguntas sobre o mesmo assunto, mas com sentido diferente, ficam tão perto no espaço
        de embeddings quanto paráfrases de verdade. Se for assim, nenhum limiar separa as duas.
      </p>

      <h2>Experimento 1: só o limiar</h2>
      <p>
        Escrevi {n(PAIRS.total)} pares de perguntas sobre ensaios clínicos. {n(PAIRS.paraphrases)} são paráfrases, que
        deveriam ter a mesma resposta. {n(PAIRS.hardNegatives)} são &ldquo;negativos difíceis&rdquo;: mudei uma coisa
        só, como um antônimo, uma negação, uma entidade, um número, o escopo ou quem faz o quê com quem. Os outros{" "}
        {n(PAIRS.unrelated)} não têm relação nenhuma. Gerei os embeddings com <code>nomic-embed-text</code> e variei o
        limiar de {n(THRESHOLD_ONLY.sweep[0], 2)} a {n(THRESHOLD_ONLY.sweep[1], 2)}.
      </p>
      <p>
        Errei. E errei para o lado ruim. Os negativos difíceis não ficaram tão perto quanto as paráfrases. Ficaram{" "}
        <strong>mais perto</strong>. A similaridade de cosseno média das paráfrases foi{" "}
        {n(THRESHOLD_ONLY.paraphraseMean, 3)}. A de cada categoria de negativo difícil ficou entre{" "}
        {n(THRESHOLD_ONLY.hardNegativeCategoryMeans[0], 2)} e {n(THRESHOLD_ONLY.hardNegativeCategoryMeans[1], 2)}.
        &ldquo;O patrocinador paga o participante?&rdquo; e &ldquo;O participante paga o patrocinador?&rdquo; (as
        perguntas do conjunto são em inglês) marcaram {n(THRESHOLD_ONLY.roleSwapSimilarity, 3)}.
      </p>
      <p>
        Na prática, subir o limiar tira primeiro os acertos bons. Nas três configurações de embedding, o menor limiar
        que bloqueou todos os negativos difíceis ficou acima de {n(THRESHOLD_ONLY.safeThresholdAbove, 2)}. Nesse ponto,
        o cache reaproveitava {pct(THRESHOLD_ONLY.paraphrasesReusedAtSafePct)} das paráfrases. Não adianta calibrar
        melhor. Embedding capta bem o assunto e capta mal os detalhes pequenos que mudam a resposta.
      </p>
      <p>
        Fui ver se era coisa de um modelo só. Repeti tudo com o <code>mxbai-embed-large</code> e com o{" "}
        <code>bge-m3</code>, que é multilíngue. Deu o mesmo. Nos dois, todas as categorias de negativos difíceis ficaram
        acima das paráfrases (
        {OTHER_EMBEDDING_MODELS.map((m, i) => (
          <span key={m.model}>
            {i > 0 ? "; " : ""}
            {n(m.hardNegativeCategoryMeans[0], 3)} a {n(m.hardNegativeCategoryMeans[1], 3)} contra{" "}
            {n(m.paraphraseMean, 3)}
          </span>
        ))}
        ). E o limiar que bloqueou todos os negativos difíceis não reaproveitou nenhuma paráfrase.
      </p>

      <h2>Experimento 2: acrescentando um juiz LLM</h2>
      <p>
        O passo seguinte foi deixar o limiar escolher um candidato e perguntar a um modelo local pequeno se uma
        resposta serve para as duas perguntas. Com um limiar folgado, de {n(JUDGE_ON_PAIRS.threshold, 2)}, o{" "}
        <code>qwen2.5:7b</code> manteve todas as paráfrases. Com um prompt guiado, rejeitou os{" "}
        {n(JUDGE_ON_PAIRS.rejectedGuided)} negativos difíceis. Com um prompt simples, rejeitou{" "}
        {n(JUDGE_ON_PAIRS.rejectedPlain)} de {n(PAIRS.hardNegatives)}.
      </p>
      <figure className="article-figure">
        <img
          src="/writing/semantic-cache-tradeoff.svg"
          alt="Gráfico de paráfrases reaproveitadas contra negativos difíceis aceitos. A linha só com limiar nunca chega ao canto seguro; limiar mais um juiz LLM chega."
          width={760}
          height={500}
        />
        <figcaption>
          Paráfrases reaproveitadas contra negativos difíceis aceitos, só com limiar e com limiar mais um juiz (rótulos
          do gráfico em inglês).
        </figcaption>
      </figure>
      <p>
        Duas coisas dessa rodada mudaram o jeito como avaliei o resto. A primeira: o <code>llama3.2:3b</code> respondeu
        &ldquo;diferente&rdquo; para todos os pares. Zero erro, zero economia. Olhando só os erros, ele seria perfeito.
        Desde então, reporto sempre economia e erro juntos. A segunda: 0 erros em {n(PAIRS.hardNegatives)} negativos
        difíceis ainda permite uma taxa de erro real de cerca de {pct(JUDGE_ON_PAIRS.ruleOfThreePct)}, com 95% de
        confiança. Resultado limpo num conjunto pequeno garante pouco.
      </p>
      <p>
        Também perguntei duas vezes a cada juiz, trocando as perguntas de lugar. Se o juiz decide pelo sentido, a ordem
        não deveria mudar nada. Mudou. O juiz 3B trocou de resposta em {n(JUDGE_ON_PAIRS.flippedByOrder.small)} dos{" "}
        {n(PAIRS.total)} pares, todos paráfrases. O 7B trocou em {n(JUDGE_ON_PAIRS.flippedByOrder.large)}, e esse par
        era o único erro dele. Exigir que as duas ordens concordassem resolveu, mas dobrou as chamadas. E tem o custo
        de tempo. Com esse limiar, o juiz 7B só compensou quando a resposta que ele evitava levava mais de{" "}
        {n(JUDGE_ON_PAIRS.breakEvenSeconds.oneOrder[0], 1)} a {n(JUDGE_ON_PAIRS.breakEvenSeconds.oneOrder[1], 1)}{" "}
        segundos para ser gerada. Perguntando nas duas ordens, mais de{" "}
        {n(JUDGE_ON_PAIRS.breakEvenSeconds.bothOrders, 1)} segundos.
      </p>

      <h2>Track A: perguntas reais contra um cache inteiro</h2>
      <p>
        Meus pares foram escritos trocando uma palavra. Esse tipo de diferença um LLM pega fácil. Então tentei de novo
        com perguntas reais de pacientes, do conjunto Medical Question Pairs (McCreery et al., KDD 2020). São{" "}
        {n(TRACK_A.questions)} perguntas. Cada uma tem uma reescrita feita por um médico, com a mesma intenção, e uma
        pergunta relacionada, com palavras parecidas e outra resposta. Coloquei as {n(TRACK_A.questions)} originais no
        cache. Depois, {n(TRACK_A.sampledPerKind)} reescritas e {n(TRACK_A.sampledPerKind)} perguntas relacionadas
        buscaram no cache inteiro, como seria em produção.
      </p>
      <p>Três coisas mudaram.</p>
      <p>
        Perguntas reais se separam melhor. Mas não o suficiente. Com limiar de{" "}
        {n(TRACK_A.wrongAtThreshold.threshold, 2)}, o cache ainda errou a resposta de{" "}
        {n(TRACK_A.wrongAtThreshold.relatedServedPct[0])} a {pct(TRACK_A.wrongAtThreshold.relatedServedPct[1])} das
        perguntas relacionadas. No teste separado, par a par, o limiar de {n(TRACK_A.onePercent.threshold, 3)} aceitou
        só 1% das perguntas relacionadas e reaproveitou {pct(TRACK_A.onePercent.rewritesReusedPct, 1)} das reescritas. No
        teste com o cache inteiro, a tabela vai até {n(TRACK_A.wholeCacheMax.threshold, 2)}: ali,{" "}
        {pct(TRACK_A.wholeCacheMax.relatedWrongPct, 1)} das perguntas relacionadas ainda receberam resposta errada, e
        só {pct(TRACK_A.wholeCacheMax.rewritesRightPct, 1)} das reescritas receberam a resposta certa.
      </p>
      <p>
        Um cache cheio também tem erro próprio. Mesmo sem perguntas feitas para confundir, {pct(TRACK_A.otherOriginal.pct, 1)} das
        reescritas caíram em outra pergunta do cache, em limiares de até {n(TRACK_A.otherOriginal.upTo, 2)}. Testando
        par por par, isso nem aparece.
      </p>
      <p>
        E o juiz piorou bastante. O <code>qwen2.5:3b</code> deixou passar {pct(TRACK_A.smallJudge.relatedAcceptedPct, 1)}{" "}
        das perguntas relacionadas (no Experimento 2 tinham sido 0 de {n(PAIRS.hardNegatives)}). E rejeitou um terço das
        reescritas válidas. O juiz maior, o <code>qwen2.5:7b</code>, não acertou mais. Só aceitou mais de tudo. E levou{" "}
        {n(TRACK_A.largeJudge.secondsPerQuery, 1)} segundos por consulta em CPU (p95 de{" "}
        {n(TRACK_A.largeJudge.p95Seconds, 1)} segundos).
      </p>
      <p>
        A comparação que funcionou foi contar respostas erradas e respostas economizadas a cada {n(1000)} consultas com
        uma pergunta próxima no cache. Fiz isso para diferentes proporções de perguntas relacionadas no tráfego:
      </p>
      <div className="article-table">
        <table>
          <thead>
            <tr>
              <th>Política</th>
              {PER_THOUSAND.relatedSharesPct.map((share) => (
                <th key={share}>{pct(share)} relacionadas</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PER_THOUSAND.policies.map((policy) => (
              <tr key={policy.id}>
                <td>
                  {policy.judge === null
                    ? `limiar ${n(policy.threshold, 2)}`
                    : `${n(policy.threshold, 2)} + juiz ${policy.judge}`}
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
        O juiz 3B economiza mais que um limiar de {n(0.85, 2)}. Só que também erra mais, e ainda acrescenta de{" "}
        {n(TRACK_A.smallJudge.secondsPerQuery[0], 1)} a {n(TRACK_A.smallJudge.secondsPerQuery[1], 1)} segundos por
        consulta em CPU, dependendo da execução. É outro ponto da mesma curva. O
        Experimento 2 fez o juiz parecer melhor do que ele é. Meus negativos difíceis, de uma palavra só, eram fáceis.
        Os quase-acertos reais não são.
      </p>
      <p>
        Para o usuário, o que importa é quantos dos acertos que ele recebe estão errados. Com 25% de tráfego
        relacionado, são {pct(WRONG_SHARE_AT_25.threshold085, 1)} no limiar de {n(0.85, 2)} e{" "}
        {pct(WRONG_SHARE_AT_25.judge3b, 1)} com o juiz 3B. No limiar de {n(0.8, 2)} e com o juiz 7B, são{" "}
        {pct(WRONG_SHARE_AT_25.threshold080, 1)} e {pct(WRONG_SHARE_AT_25.judge7b, 1)}. Com 50% de tráfego relacionado,
        todas as políticas erram mais ou menos um acerto em cada dez, ou mais.
      </p>
      <p>
        O conjunto de dados só rotula cada pergunta em relação à própria original. Então, quando uma consulta cai numa
        pergunta <em>diferente</em> do cache, não há rótulo dizendo se a resposta está certa. Rotulei esses casos à
        mão. Para cada um, perguntei se a resposta da pergunta do cache responderia a consulta. Dos{" "}
        {n(HAND_LABELS.pairs)} pares, {n(HAND_LABELS.labeled)} ganharam rótulo e {n(HAND_LABELS.unknown)} ficaram em
        aberto. Por isso os números que dependem deles viram faixas. A maioria era mesmo resposta errada. Com limiar de{" "}
        {n(HAND_LABELS.threshold, 2)}, as perguntas relacionadas receberam resposta errada em{" "}
        {n(HAND_LABELS.relatedWrongPct.labeled[0], 1)} a {pct(HAND_LABELS.relatedWrongPct.labeled[1], 1)} dos casos,
        contra {pct(HAND_LABELS.relatedWrongPct.allWrong, 1)} quando eu contava todos como erro. Os rótulos baixam os
        números de resposta errada de 1 a {n(HAND_LABELS.maxDropPoints)} pontos e não mudam nenhuma conclusão. A tabela
        e as proporções acima ainda contam todos esses casos como erro. Então leia como um limite superior.
      </p>

      <h2>Um modelo treinado para a tarefa não ajudou</h2>
      <p>
        A pergunta óbvia: por que usar um LLM, se existem modelos treinados para dizer se duas perguntas querem dizer a
        mesma coisa? Eles deveriam ser melhores e bem mais baratos. Testei um, um cross-encoder treinado com perguntas
        duplicadas (<code>{CROSS_ENCODER.model}</code>). Nos meus pares escritos à mão, ele foi pior que todos os
        juízes que funcionaram. Com limiar de pontuação de {n(CROSS_ENCODER.onPairs.threshold, 2)}, reaproveitou{" "}
        {pct(CROSS_ENCODER.onPairs.paraphrasesReusedPct)} das paráfrases e ainda aceitou{" "}
        {pct(CROSS_ENCODER.onPairs.hardNegativesAcceptedPct)} dos negativos difíceis. Nas perguntas reais, comparei par
        a par com o limiar de similaridade simples, na mesma proporção de perguntas relacionadas aceitas. Ele
        reaproveitou menos reescritas:
      </p>
      <div className="article-table">
        <table>
          <thead>
            <tr>
              <th>Política</th>
              <th>Relacionadas aceitas</th>
              <th>Reescritas reaproveitadas</th>
            </tr>
          </thead>
          <tbody>
            {CROSS_ENCODER.matched.map((row) => (
              <tr key={row.id}>
                <td>
                  {row.cosine ? "limiar de similaridade" : "cross-encoder"} {n(row.threshold, 2)}
                </td>
                <td>{pct(row.relatedAcceptedPct, 1)}</td>
                <td>{pct(row.rewritesReusedPct, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        É barato, cerca de {n(CROSS_ENCODER.millisecondsPerPair)} milissegundos por par em CPU. Mas foi pior que o
        limiar que deveria superar. É um modelo só, treinado com perguntas gerais e testado em perguntas médicas. Isso
        não prova que nenhum modelo parecido funcionaria. Prova que escolher um modelo treinado para equivalência não
        resolve sozinho. Ainda é preciso medir nas suas perguntas.
      </p>

      <h2>O que eu faria ao projetar um cache semântico</h2>
      <ul className="article-list">
        <li>
          Primeiro, decida quantas respostas erradas você aceita. Por exemplo, 1 a cada {n(1000)} consultas. Depois,
          escolha a política que mais economiza sem passar disso. O padrão de {n(0.75, 2)} não responde nenhuma das duas
          coisas.
        </li>
        <li>
          Teste contra o cache inteiro, com quase-acertos reais. Teste com pares não pega colisão com outras perguntas
          do cache. E negativo escrito à mão faz qualquer juiz parecer bom.
        </li>
        <li>
          Reporte economia e erro juntos, para diferentes misturas de tráfego. A política certa depende de quantas
          perguntas relacionadas, mas diferentes, chegam. Só o tráfego de produção diz isso.
        </li>
        <li>
          Falhe fechado. Use embedding para achar candidatos. Não deixe o embedding decidir sozinho que duas perguntas
          são iguais. Na dúvida, chame o modelo.
        </li>
        <li>
          Mesma pergunta nem sempre é mesma resposta. A resposta em cache pode estar velha. Pode ser de um usuário com
          outras permissões, de outra versão do documento ou de outra conversa. O embedding não vê nada disso. Isso tem
          de entrar na chave do cache ou na decisão de reaproveitar. Não testei isso aqui.
        </li>
        <li>
          O juiz acrescenta latência na maioria dos acertos. Com modelos pequenos, não ganha claramente de um limiar
          mais rígido. Só vale a pena quando a resposta que ele evita é cara de gerar.
        </li>
      </ul>

      <h2>Limitações</h2>
      <p>
        Um domínio, um idioma, perguntas curtas e amostras pequenas: 5 pares por categoria de negativo difícil nos
        Experimentos 1 e 2, e {n(TRACK_A.sampledPerKind)} + {n(TRACK_A.sampledPerKind)} consultas no Track A. Os
        rótulos são julgamento humano. Só julguei as duas ordens nos pares escritos à mão. O Track A ainda julga uma.
        Modelos de fronteira talvez julguem melhor, mas custam bem mais por verificação.
      </p>
      <p>
        Os juízes rodaram em runners gratuitos de CPU, e lá a latência varia. O mesmo juiz 3B levou{" "}
        {n(JUDGE_ON_PAIRS.latencyBetweenRuns[0], 1)} segundo por chamada numa execução e{" "}
        {n(JUDGE_ON_PAIRS.latencyBetweenRuns[1], 1)} na seguinte. Então leia latências e pontos de equilíbrio como
        ordem de grandeza. Em GPU seriam bem menores, e isso eu não medi. Um veredito desse juiz também mudou entre as
        duas execuções, com temperatura 0. Num conjunto pequeno, um par muda o resultado.
      </p>
      <p>
        Testei o cross-encoder par a par, e não contra o cache inteiro. E testei só um. Um cross-encoder treinado com
        perguntas do mesmo domínio continua sem teste. Uma verificação de implicação nos dois sentidos também.
      </p>
      <p>
        O código, os dados e os resultados brutos estão no <a href={REPO}>GitHub</a> (em inglês). Todos os números
        acima vêm de execuções que o GitHub Actions commitou lá.
      </p>
    </>
  );
}
