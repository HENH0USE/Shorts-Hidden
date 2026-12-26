(() => {
  // Separate entries with |. Each list can be edited independently.
  const terms = (text) => [...new Set(text.trim().split(/\s*\|\s*/))];

  const factAdjectives = terms(`
    interesting | surprising | unusual | little-known | lesser-known | remarkable | unexpected | obscure | curious | overlooked |
    hidden | forgotten | fascinating | intriguing | rare | revealing | striking | notable | unexplored | underrated |
    compelling | memorable | puzzling | mysterious | surprising to most | widely misunderstood | often ignored | rarely discussed | seldom mentioned | rarely seen |
    eye-opening | thought-provoking | counterintuitive | astonishing | extraordinary | unexpected but true | hard-to-believe | surprising and useful | carefully documented | newly discovered |
    historical | modern | practical | important | surprising historical | surprising scientific | surprising cultural | surprising technical | surprising economic | surprising social |
    influential | significant | groundbreaking | pioneering | controversial | disputed | debated | widely accepted | widely shared | widely cited |
    overlooked historical | overlooked scientific | overlooked cultural | overlooked practical | overlooked technical | overlooked social | overlooked economic | little-known historical | little-known scientific | little-known cultural |
    lesser-known historical | lesser-known scientific | lesser-known cultural | little-known practical | little-known technical | forgotten historical | forgotten cultural | forgotten scientific | hidden historical | hidden cultural |
    well-documented | firsthand | firsthand historical | firsthand personal | personal | real | real-world | vivid | detailed | concise |
    accessible | nuanced | unexpected historical | unexpected scientific | unexpected cultural | unexpected practical | unexpected technical | surprising personal | compelling historical | compelling personal |
    important historical | important scientific | important cultural | important practical | important technical | surprising modern | intriguing historical | intriguing cultural | intriguing scientific | useful
  `);

  const factTypes = terms(`
    facts | stories | details | anecdotes | insights | observations | findings | examples | accounts | perspectives |
    viewpoints | explanations | lessons | discoveries | developments | breakthroughs | milestones | events | moments | episodes |
    records | reports | studies | analyses | discussions | debates | questions | answers | ideas | theories |
    concepts | principles | methods | approaches | techniques | strategies | practices | patterns | trends | changes |
    challenges | problems | solutions | arguments | controversies | interpretations | comparisons | connections | relationships | influences |
    predictions | possibilities | scenarios | experiments | demonstrations | illustrations | case studies | interviews | testimonies | recollections |
    biographies | narratives | arguments and counterarguments | research findings | historical accounts | personal accounts | first impressions | expert opinions | reader questions | common questions |
    frequently asked questions | practical examples | historical examples | real-world examples | scientific findings | cultural observations | technical details | economic reports | social studies | comparative studies |
    research reports | field reports | eyewitness accounts | personal stories | origin stories | success stories | cautionary tales | case histories | oral histories | expert discussions |
    panel discussions | public debates | research summaries | literature reviews | book reviews | documentary accounts | archival records | primary sources | source notes | research questions |
    open questions | common misconceptions | popular theories | alternative theories | competing explanations | practical lessons | useful resources | research methods | expert interviews | historical perspectives
  `);

  const aspects = terms(`
    history | science | origins | future | impact | role | evolution | story | meaning | development |
    background | context | structure | design | purpose | function | importance | significance | influence | relevance |
    discovery | invention | creation | growth | decline | transformation | progress | innovation | adoption | expansion |
    culture | economics | politics | psychology | philosophy | sociology | anthropology | geography | ethics | education |
    technology | engineering | research | evidence | theory | practice | methodology | measurement | analysis | interpretation |
    economic impact | cultural impact | social impact | environmental impact | historical context | cultural context | social context | technical context | scientific basis | theoretical basis |
    practical use | everyday use | industrial use | commercial use | scientific use | public perception | public understanding | public debate | media coverage | popular appeal |
    historical development | modern development | future development | long-term effects | short-term effects | unintended consequences | key challenges | current limitations | future possibilities | emerging trends |
    design principles | underlying mechanisms | core concepts | key ideas | central questions | common misconceptions | major debates | competing theories | research findings | available evidence |
    historical sources | documentary record | cultural significance | economic significance | social significance | political significance | environmental significance | ethical questions | legal context | educational value |
    practical applications | research methods | technical advances | notable discoveries | key milestones | influential figures | major institutions | regional differences | global reach | local impact |
    cultural traditions | historical precedents | changing attitudes | emerging research | future challenges | public policy | social change | knowledge gaps | areas of uncertainty | unresolved questions
  `);

  const explainers = terms(`
    explained | explained simply | explained in depth | explained by experts | explained for beginners | explained step by step | explained clearly | explained in plain English | explained from scratch | explained with examples |
    explained visually | explained with diagrams | explained with animation | explained through stories | explained with analogies | explained with evidence | explained using data | explained by researchers | explained by specialists | explained by historians |
    explained by scientists | explained by engineers | explained by teachers | explained by practitioners | explained by journalists | explained in detail | explained in context | explained in five minutes | explained in ten minutes | explained in twenty minutes |
    explained in one lesson | explained in a nutshell | explained without jargon | explained for students | explained for kids | explained for adults | explained for curious minds | explained for the general public | explained for newcomers | explained for professionals |
    explained for enthusiasts | explained for researchers | explained for teachers | explained for parents | explained for learners | explained for nonexperts | explained for everyday life | explained with real examples | explained with case studies | explained with demonstrations |
    explained with experiments | explained with stories from history | explained through case studies | explained through experiments | explained through research | explained through examples | explained through comparisons | explained through interviews | explained through primary sources | explained through data |
    explained from a historical perspective | explained from a scientific perspective | explained from a cultural perspective | explained from an economic perspective | explained from a social perspective | explained from a technical perspective | explained from an ethical perspective | explained from a practical perspective | explained from a global perspective | explained from a local perspective |
    explained from the beginning | explained from first principles | explained from the ground up | explained from both sides | explained from different angles | explained from multiple viewpoints | explained through its history | explained through its development | explained through its applications | explained through its impact |
    explained with its history | explained with its origins | explained with its applications | explained with its limitations | explained with its benefits | explained with its risks | explained with its challenges | explained with its controversies | explained with its misconceptions | explained with its key concepts |
    explained in everyday terms | explained in practical terms | explained in scientific terms | explained in historical terms | explained in technical terms | explained in accessible language | explained in simple language | explained in straightforward terms | explained in a visual guide | explained in a beginner guide |
    explained in an overview | explained in a short lesson | explained in a full lecture | explained in a deep dive | explained in a detailed breakdown | explained with questions and answers | explained with expert commentary | explained with archival footage | explained with practical demonstrations | explained with a timeline
  `);

  const topicFormats = terms(`
    documentary | video essay | interview | analysis | case study | in detail | behind the scenes | myths and facts | mysteries | discoveries |
    full documentary | short documentary | mini documentary | investigative documentary | historical documentary | science documentary | nature documentary | travel documentary | cultural documentary | educational documentary |
    documentary series | documentary film | documentary clips | documentary interview | long video essay | short video essay | research essay | visual essay | critical essay | historical essay |
    expert interview | long interview | video interview | panel interview | radio interview | interview highlights | interview series | expert discussion | panel discussion | roundtable discussion |
    public discussion | group discussion | informal discussion | debate | moderated debate | public debate | expert debate | discussion panel | conference panel | audience questions |
    lecture | guest lecture | university lecture | public lecture | recorded lecture | lecture series | classroom lesson | masterclass | workshop | seminar |
    conference talk | keynote speech | conference presentation | research presentation | academic presentation | conference lecture | public talk | educational talk | expert talk | recorded webinar |
    tutorial | beginner tutorial | practical tutorial | step-by-step tutorial | video guide | beginner guide | complete guide | field guide | visual guide | reference guide |
    demonstration | practical demonstration | live demonstration | experimental demonstration | experiment | experiment results | field experiment | laboratory experiment | practical examples | real-world examples |
    deep dive | detailed breakdown | overview | introduction | beginner introduction | quick overview | comprehensive overview | historical overview | research overview | illustrated overview |
    timeline | history explained | origins explained | evolution explained | current developments | latest research | research review | literature review | comparative analysis | critical analysis |
    practical analysis | historical analysis | scientific analysis | economic analysis | cultural analysis | social analysis | case studies | success stories | lessons learned | questions and answers
  `);

  // These are complete question phrases so they work with singular and plural topics.
  const howAngles = terms(`
    how to understand {topic} | how to learn about {topic} | how to study {topic} | how to explore {topic} | how to research {topic} | how to explain {topic} | how to discuss {topic} | how to evaluate {topic} | how to compare approaches to {topic} | how to find reliable information about {topic} |
    how to get started with {topic} | how to build knowledge about {topic} | how to improve understanding of {topic} | how to ask better questions about {topic} | how to investigate {topic} | how to analyze {topic} | how to interpret {topic} | how to think critically about {topic} | how to approach {topic} | how to describe {topic} |
    how to recognize examples of {topic} | how to identify patterns in {topic} | how to spot misconceptions about {topic} | how to check claims about {topic} | how to verify information about {topic} | how to find sources on {topic} | how to read research on {topic} | how to use evidence when studying {topic} | how to compare sources on {topic} | how to question assumptions about {topic} |
    how people learn about {topic} | how experts study {topic} | how researchers investigate {topic} | how historians approach {topic} | how scientists study {topic} | how educators explain {topic} | how journalists report on {topic} | how practitioners approach {topic} | how communities discuss {topic} | how students learn about {topic} |
    how people think about {topic} | how people talk about {topic} | how people experience {topic} | how people encounter {topic} | how people understand {topic} | how people use knowledge of {topic} | how people share ideas about {topic} | how people teach {topic} | how people document {topic} | how people compare examples of {topic} |
    how knowledge of {topic} develops | how ideas about {topic} evolve | how research on {topic} develops | how theories about {topic} change | how debates about {topic} unfold | how evidence about {topic} is assessed | how information about {topic} spreads | how views on {topic} change | how interest in {topic} grows | how questions about {topic} are answered |
    how to put {topic} in context | how to trace the history of {topic} | how to explore the origins of {topic} | how to examine the impact of {topic} | how to study the development of {topic} | how to explain the importance of {topic} | how to assess the role of {topic} | how to investigate the meaning of {topic} | how to understand debates about {topic} | how to explore perspectives on {topic} |
    how to connect {topic} to everyday life | how to relate {topic} to current events | how to compare historical views on {topic} | how to examine cultural views on {topic} | how to explore scientific views on {topic} | how to consider ethical questions about {topic} | how to discuss economic issues around {topic} | how to explore social questions about {topic} | how to study regional differences in {topic} | how to compare global views on {topic} |
    how to find examples of {topic} | how to find case studies on {topic} | how to find interviews about {topic} | how to find lectures on {topic} | how to find documentaries on {topic} | how to find primary sources on {topic} | how to find expert commentary on {topic} | how to find data about {topic} | how to find historical records on {topic} | how to find recent research on {topic} |
    how to break down {topic} | how to summarize {topic} | how to map ideas about {topic} | how to review arguments about {topic} | how to weigh evidence about {topic} | how to examine claims about {topic} | how to identify gaps in research on {topic} | how to compare theories about {topic} | how to distinguish facts from myths about {topic} | how to follow new developments in {topic}
  `);

  const extraAngles = [
    (topic) => `things you didn't know about ${topic}`,
    (topic) => `deep dive into ${topic}`,
    (topic) => `a closer look at ${topic}`,
    (topic) => `what to know about ${topic}`,
    (topic) => `why ${topic} matters`,
    (topic) => `real world examples of ${topic}`,
    (topic) => `different perspectives on ${topic}`,
    (topic) => `common questions about ${topic}`,
    (topic) => `what makes ${topic} unique`
  ];

  function normalizeKeyword(keyword) {
    return String(keyword ?? "").trim().replace(/\s+/g, " ");
  }

  function cleanRelatedTerms(relatedTerms, keyword) {
    const topicWords = new Set(normalizeKeyword(keyword).toLocaleLowerCase().split(/\s+/));
    return [...new Set((Array.isArray(relatedTerms) ? relatedTerms : [])
      .filter((term) => typeof term === "string")
      .map((term) => term.toLocaleLowerCase().trim())
      .filter((term) => /^[\p{L}\p{N}-]{4,}$/u.test(term) && !topicWords.has(term)))].slice(0, 24);
  }

  const pick = (items) => items[Math.floor(Math.random() * items.length)];

  function makeBaseQuery(topic) {
    // Choose a category first so adjective/type combinations do not drown out other angles.
    switch (Math.floor(Math.random() * 6)) {
      case 0: return `${pick(factAdjectives)} ${pick(factTypes)} about ${topic}`;
      case 1: return `the ${pick(aspects)} of ${topic}`;
      case 2: return `${topic} ${pick(explainers)}`;
      case 3: return `${topic} ${pick(topicFormats)}`;
      case 4: return pick(howAngles).replace("{topic}", () => topic);
      default: return pick(extraAngles)(topic);
    }
  }

  function generateRandomQuery(keyword, recentVariations = [], relatedTerms = []) {
    const topic = normalizeKeyword(keyword);
    if (!topic) return null;
    const related = cleanRelatedTerms(relatedTerms, topic);
    const recent = Array.isArray(recentVariations) ? recentVariations.filter((query) => typeof query === "string") : [];
    const recentSet = new Set(recent);
    let query;
    // Try fresh variations without building the full set of possible combinations.
    for (let attempt = 0; attempt < 40; attempt += 1) {
      if (related.length && Math.random() < 0.75) {
        const term = pick(related);
        const suffix = pick(["", " explained", " examples"]);
        query = `${topic} ${term}${suffix}`;
      } else {
        query = makeBaseQuery(topic);
      }
      if (!recentSet.has(query)) return query;
    }
    return query === recent.at(-1) ? `${topic} different perspectives` : query;
  }

  globalThis.YSTKeywordSearch = Object.freeze({
    normalizeKeyword,
    generateRandomQuery,
    // Bound stored history even with the expanded lists.
    getHistoryLimit: () => 256
  });
})();
