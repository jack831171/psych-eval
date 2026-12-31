// Bilingual cue matching for a clinician's first pass. Missing cues never establish safety.
// Recognize a change or recent use and the substance in the same phrase. A drug
// name alone often appears in history, counseling, or an unrelated medication list.
const activatingAgent = String.raw`(?:抗(?:憂|抑)鬱(?:劑|藥)|類固醇|刺激(?:物|劑)|興奮劑|安非他命|古柯鹼|可卡因|大麻|(?:anti[- ]?depressants?|SSRIs?|SNRIs?|corticosteroids?|steroids?|predniso(?:ne|lone)|dexamethasone|stimulants?|(?:meth)?amphetamines?|cocaine|cannabis|marijuana|sertraline|fluoxetine|escitalopram|venlafaxine)\b)`;
const anyMedication = String.raw`(?:${activatingAgent}|[\u4e00-\u9fff]{0,4}(?:藥物|藥劑|藥)|(?:medication|medicine|drug|antihistamine|anticholinergic|sedative|sleeping pill)s?\b)`;
function exposurePattern(agent) {
  const change = String.raw`(?:開始(?:服用|使用|施打|吸食)?|(?:最近|近期|昨[天晚]|今天)(?:服用|使用|吸食)|新增|新開(?:始)?(?:服用)?|加(?:重|大)(?:了)?(?:劑量)?|加用)(?:一種|一款|一個)?\s*`;
  const start = String.raw`\b(?:started|initiated|added|increased|began|(?:recently|just) (?:used|took|smoked))\s+(?:(?:taking|using|smoking|the|a|an|new|dose of)\s+){0,4}`;
  const after = String.raw`\s*(?:加量|加藥|劑量(?:增加|調高)|(?:dose\s+)?(?:was\s+)?(?:started|added|increased)|(?:use|exposure)\s+(?:today|yesterday|last (?:night|week)))`;
  return new RegExp('(?:' + change + '|' + start + ')' + agent + '|' + agent + after, 'gi');
}

const cues = {
  suicide: /自殺(?:意念|意圖|念頭|想法)?|輕生|尋短|不想活(?:了|下去)?|想死|活著沒(?:有)?意思|希望(?:自己)?(?:死去|不要醒來)|\bsuicid(?:al(?:ity)?|e)\b|\bSI\b|wish(?:es)? (?:to (?:be dead|die)|not to wake up)|want(?:s)? to (?:die|end (?:my|his|her|their) life|kill (?:my|him|her|them)self)|better off dead|(?:do(?:es)? not|don[’']t|doesn[’']t) want to (?:live|wake up)/gi,
  selfHarm: /自傷|自殘|self[- ](?:harm(?:ed|ing)?|injur(?:y|ed))\b/gi,
  suicidePlan: /\b(?:SI|suicidal (?:thoughts|ideation)) with (?:intent|(?:an? )?(?:specific )?plan)\b|(?:打算|計畫|計劃|決定|準備|要在)[^，,。;；]{0,14}?(?:自殺|結束(?:自己)?(?:的)?生命|輕生|尋短)|(?:自殺|輕生)(?:的)?(?:計畫|計劃|意圖)|寫(?:了|好)?遺書|交代後事|\b(?:suicid(?:e|al) (?:plan|intent)|(?:plan(?:s|ning)?|intend(?:s)?|going) to (?:kill (?:my|him|her|them)self|end (?:my|his|her|their) life|die)|(?:wrote|written) (?:a )?suicide note)\b/gi,
  attempt: /自殺未遂|輕生未遂|(?:試圖|嘗試)(?:自殺|輕生)|\b(?:attempted suicide|suicide attempt|attempted to (?:kill (?:my|him|her|them)self|end (?:my|his|her|their) life))\b/gi,
  plan: /(?<!沒)(?:有|已有)(?:個|一個)?(?:計畫|計劃)|(?:已)?(?:訂下|訂好|擬定|擬好|做好|定好)(?:今晚|今天|明天|具體|明確)?(?:的)?(?:計畫|計劃)|已有(?:具體|明確)?(?:計畫|計劃)|(?<!沒)(?:有|具)(?:具體|明確)(?:的)?(?:計畫|計劃)|\b(?:has|have|with) (?:an? )?(?:specific |concrete |active |clear )?plan\b/gi,
  dangerOthers: /(?:要|想|打算|揚言|威脅|準備)(?:去)?(?:殺|傷害|攻擊|打死)(?:人|他|她|家人|別人|同事|鄰居|父|母|妻|兒|對方)|持(?:刀|械)威脅|正在(?:毆打|攻擊)|想殺人|殺人意(?:念|圖)|傷人(?:意念|意圖|計畫)|他殺意念|\bhomicidal(?: ideation| intent)?\b|\bHI\b|\b(?:threaten(?:s|ed|ing)?|intend(?:s)?|plan(?:s|ning)?|want(?:s)?) to (?:kill|attack|hurt) (?!myself|himself|herself|themselves)\w+/gi,
  commands: /(?:聲音|幻聽)[^，,。;；]{0,12}(?:叫|命令|要求)[^，,。;；]{0,7}(?:傷害|自殺|去死|殺人|動手)|\b(?:voices?|command hallucinations?) (?:are )?(?:telling|tells?|ordering|orders?|commanding) .{0,22}?(?:harm|kill|hurt)\b/gi,
  overdose: /(?:藥物|服藥|吞藥|吃藥)過量|(?:過量|超量)(?:服用|服藥|吞服|用藥)|(?:吞(?:了|下)|吃了|服下)(?:(?:大量|很多)|(?:一整|整|一大)(?:瓶|盒|把|包))(?:的)?(?:安眠藥|藥|藥物)|\boverdos(?:e[ds]?|ing)\b|\bself[- ]poison(?:ed|ing)\b|\b(?:swallowed|took) (?:a |an? (?:entire|whole) |the whole )(?:bottle|handful) of (?:pills|tablets|medication)\b/gi,
  unstable: /意識不清|失去意識|(?:無法|難以)(?:喚醒|叫醒)|叫不醒|昏迷|抽搐|癲癇(?:發作|持續狀態)|(?:新發|劇烈|突然)(?:胸痛|偏癱)|呼吸(?:抑制|窘迫)|嚴重呼吸困難|生命徵象不穩|\b(?:unconscious|unresponsive|not respons(?:ive|ing) to (?:voice|pain)|shallow breathing|seizures?|convuls(?:ing|ions?)|severe (?:dyspn(?:oe|e)a|chest pain)|respiratory (?:depression|distress)|unstable vital signs|cannot be (?:roused|awakened))\b/gi,
  confusion: /意識(?:混亂|變化|改變|波動|起伏|時清時亂)|(?:意識|注意力|清醒程度)(?:忽好忽壞|時好時壞)|(?:注意力|警醒度|清醒程度)(?:明顯)?(?:波動|起伏)|定向(?:力)?(?:障礙|混亂)|認不得(?:家人|家裡)|(?:搞|分|弄)不清(?:時間|地點|人事時地)|(?:急性|突然|新發)(?:精神|認知|意識)?(?:混亂|錯亂)|譫妄|\b(?:delirium|disorient(?:ed|ation)|confus(?:ed|ion)|fluctuating (?:attention|alertness|consciousness)|altered mental status)\b/gi,
  acute: /突然|急性|急遽|新發|忽然|今天|今日|昨[天晚]|今晨|(?:近|過去|這)[一二兩三幾數\d]+(?:天|小時)|\b(?:acute(?:ly)?|sudden(?:ly)?|new[- ]onset|today|yesterday|overnight|since (?:this|last) (?:morning|night))\b/gi,
  fever: /(?:體溫|temperature|temp\.?)\s*(?:(?:3[89]|4[0-3])(?:\.\d+)?)\s*(?:℃|°\s*C|攝氏|度)?(?![0-9F])|發(?:高)?燒|高(?:熱|燒)|\b(?:fever|febrile|hyperthermia)\b/gi,
  rigidity: /(?:全身|肌肉)(?:嚴重)?(?:僵硬|強直)|\b(?:muscle rigidity|muscular rigidity|rigid muscles|clonus)\b/gi,
  catatonia: /緊張症|僵直症|僵住不動|\b(?:catatoni[ac]|waxy flexibility)\b/gi,
  impairedIntake: /不吃不喝|無法(?:進食|喝水)|拒絕(?:飲水|進食|喝水)|\b(?:no oral intake|refus(?:es|ing) to (?:eat|drink))\b/gi,
  withdrawal: /酒精戒斷|戒斷(?:症狀|酒精)|(?:停酒|斷酒|戒酒|減酒)|\b(?:alcohol withdrawal|stopp(?:ed|ing) drinking|quit drinking|stopped alcohol|abrupt alcohol cessation|last drink)\b/gi,
  withdrawalSign: /手抖|顫抖|震顫|冒汗|盜汗|\b(?:trem(?:ors?|ulous)|diaphor(?:esis|etic)|sweating)\b/gi,
  severeWithdrawal: /震顫性譫妄|\bdelirium tremens\b/gi,
  depression: /(?<!抗)憂鬱(?!劑|藥)|(?<!抗)抑鬱(?!劑|藥)|(?:情緒|心情)低(?:落|沉)|(?:失去|喪失|沒有)(?:興趣|樂趣)|提不起(?:勁|興趣)|(?:做什麼|什麼都)(?:沒興趣|沒意思)|快感缺失|\b(?:depress(?:ed|ion|ive mood)|low mood|anhedonia|loss of (?:interest|pleasure)|lost interest)\b/gi,
  maniaCore: /睡眠需求(?:明顯)?(?:減少|降低)|(?:少睡|睡很少|不睡|幾乎沒睡)[^，,。;；]{0,8}(?:不累|精力充沛|精神很好)|情緒(?:異常)?(?:高昂|高漲)|躁(?:期|症|狂)|輕躁|\b(?:mania|manic|hypomani[ac]|decreased need for sleep|reduced need for sleep|elevated mood|grandios(?:e|ity))\b/gi,
  energy: /精力(?:旺盛|充沛)|精神(?:很好|特別好)|仍不(?:覺得)?累|也不(?:覺得)?累|不覺得累|\b(?:energ(?:etic|ized)|full of energy|without (?:feeling )?tired|not (?:at all )?tired)\b/gi,
  sleep: /(?:只睡|僅睡|睡不到|幾乎(?:沒|不)睡|不太需要睡|睡很少|不睡覺)|\b(?:little sleep|barely sleep(?:ing)?|sle(?:pt|eps?) (?:only |just )?(?:[1-4]|one|two|three|four) hours?)\b/gi,
  activation: /話(?:量|明顯)?變多|話量增加|話多|話講不完|語速(?:快|加快)|滔滔不絕|思緒奔(?:逸|馳)|衝動(?:消費|購物|花錢)|揮霍|誇大|\b(?:pressured speech|racing thoughts|overspending|spending spree|talkative)\b/gi,
  psychosis: /幻(?:聽|視|覺)|妄想|聽(?:見|到)(?:有)?(?:[^，,。;；]{0,5})?(?:有人|聲音|聲響)[^，,。;；]{0,6}(?:叫|罵|說話|命令)|(?:相信|確信|堅信)(?:有人|鄰居|同事)[^，,。;；]{0,8}(?:監視|監控|下毒|害他|害她|跟蹤)|\b(?:hallucinat(?:es?|ing|ions?)|delusions?|paranoi[ad]|hears? voices|hearing voices|psychosis|psychotic symptoms)\b/gi,
  anxiety: /焦慮|恐慌|擔(?:心|憂)(?:過度|太多|停不下來)|過度(?:擔心|擔憂)|\b(?:anxi(?:ety|ous)|panic (?:attacks?|episodes?)|excessive worry|uncontrollable worry)\b/gi,
  activatingExposure: exposurePattern(activatingAgent),
  newMedication: exposurePattern(anyMedication),
  postpartum: /產後|剛生產|\b(?:postpartum|postnatal|recently gave birth)\b/gi,
};
const absoluteBreak = /[。！？!?；;\n]|(?<!\d)\.(?!\d)|(?:然而|不過|但是|但|可是)|\b(?:but|however|although|yet)\b/gi;
const subject = /家族史|家族病史|family history|\bFHx\b|\b(?:father|mother|brother|sister|wife|husband|son|daughter)(?:['’]s)?\b|父親|母親|爸爸|媽媽|哥哥|姐姐|太太|丈夫|女兒|兒子|兄長/gi;
const patientOrReporter = /個案|患者|病人|案主|本人|表示|發現|轉述|說|提到|觀察|描述|\b(?:patient|reports?|states?|says?|observed|notes?|found|per \w+)\b/gi;
const negative = /否認|從未|並無|並未|不曾|沒有|無(?!法)|未(?:有|見|出現|發生|提及)|未問及|未評估|不會|不想要|不想(?=再?自殺)|\b(?:denies|deny|denied|denying|negative for|without|never|no(?: evidence of| signs? of| thoughts? of)?|not(?: currently)?|hasn't|doesn't|didn't|isn't)\b/gi;
const historical = /既往|過去|以前|曾(?:經|有|因|出現|發生|於|在)?|多年前|[一二兩三四五六七八九十\d]+年前|童年|青少年時|\b(?:history of|hx of|hx|historical|previous(?:ly)?|remote|in childhood|years? ago|as a (?:teen|child)|used to)\b/gi;
const current = /目前|當下|現(?:在|有|正)|如今|今天|今日|昨[天晚]|此刻|這次|此次|近(?:日|期)|\b(?:now|currently|today|tonight|yesterday|this (?:time|week|morning)|recent(?:ly)?)\b/gi;
const possible = /是否|有無|(?:尚)?未(?:詢問|問及|評估|釐清)|待(?:排除|確認)|\b(?:screen(?:ing)? for|rule out|r\/o|query|asked about|assess for)\b/gi;

function lastIndex(text, regex) {
  let end = -1;
  for (const match of text.matchAll(regex)) end = match.index + match[0].length;
  return end;
}

// Preserve list negation across commas only for compact, bare list items. Strong new
// predicates and changes in speaker restart the assertion context.
function clauses(text) {
  return text.split(absoluteBreak).flatMap(sentence => {
    const results = [];
    for (const original of sentence.split(/[,，]/u)) {
      const fragment = original.trim();
      if (!fragment) continue;
      const previous = results.at(-1);
      const listed = /^(?:(?:或|及|以及|和|或是)|(?:or|and)\s+)?(?:SI|HI|AVH|suicidal ideation|homicidal ideation|hallucinations?|delusions?|depression|anxiety|mania|自殺意念|他殺意念|自傷|幻聽|妄想|躁症|憂鬱|焦慮)[.。 ]*$/iu.test(fragment);
      if (previous && listed && lastIndex(previous, negative) >= 0) results[results.length-1] += '、' + fragment;
      else results.push(fragment);
    }
    return results;
  });
}

function assertion(clause, match) {
  const before = clause.slice(0, match.index);
  const after = clause.slice(match.index + match[0].length);
  const family = lastIndex(before, subject);
  if (family > lastIndex(before, patientOrReporter) || /^(?:家族史|家族病史)/u.test(after)) return 'other';
  if (/^(?:狀況|情形)?(?:及|與|或)?[^。；]{0,12}(?:尚未釐清|尚未確認|資料不詳)/u.test(after)) return 'unknown';
  // A reporting relative speaking about their own symptoms is not the patient.
  if (/\b(?:wife|mother|sister|daughter) (?:says|reports|states) (?:that )?she\b|\b(?:husband|father|brother|son) (?:says|reports|states) (?:that )?he\b|(?:家屬|父親|母親|太太|丈夫)(?:說|自述|表示)(?:自己|本人)/iu.test(before) && !/\bpatient\b|患者|個案|病人/iu.test(before.slice(family))) return 'other';
  const time = lastIndex(before, current);
  const recent = /(?:今[日天晨晚]|昨[日天晚]|剛剛|稍早)(?:曾(?:經)?)?[^，,。;；]{0,12}$/u.test(before)
    || /^(?:\s*)(?:today|tonight|yesterday|this morning|last night)\b/i.test(after)
    || /(?:過去|近)[一二兩三四五六七八九十數幾\d]+(?:天|日|小時|週|周|星期|個月)/u.test(before);
  const timeSuffix = after.replace(/^\s+(?:attempt|ideation|thoughts?|intent|plan)\b/i, '');
  if ((!recent && lastIndex(before, historical) > time) ||
      /^(?:的)?(?:病史|史(?!料))|^\s*(?:(?:many|several|\d+|two|three|ten) )?years? ago\b|^\s+(?:in (?:19|20)\d{2}|last year|in childhood|as a (?:child|teen))\b/iu.test(timeSuffix)) return 'history';
  const newAssertion = lastIndex(before, /(?:又|仍|卻)(?:出現|表示|說|有)|仍有|並出現|並有|\b(?:endorses?|reports?|describes?|develop(?:ed|s)|admits?|now has|and (?:has|is|had|became|began|begins|started|made|took|hears?|hearing|experiences?|shows?))\b/gi);
  if (lastIndex(before, possible) > newAssertion || /^\s*[:：]?\s*(?:未(?:問及|評估|確認)|不(?:詳|明)|unknown|unclear|not assessed)/iu.test(after)) return 'unknown';
  if (lastIndex(before, negative) > newAssertion || /^\s*[:：]?\s*(?:否認|陰性|皆無|均無|\(-\)|(?:is |are )?(?:denied|absent|negative)\b)/iu.test(after)) return 'negative';
  return 'present';
}

function collect(text) {
  const parts = clauses(text);
  return Object.fromEntries(Object.entries(cues).map(([key, regex]) => {
    const evidence = {present: [], negative: [], history: []};
    for (const part of parts) {
      for (const match of part.matchAll(regex)) {
        if (/^(?:si|hi)$/iu.test(match[0]) && match[0] !== match[0].toUpperCase()) continue;
        // A general future plan (e.g. holiday or work) is not a suicide plan.
        if (key === 'plan' && /^(?:\s+(?:for|to|about)|(?:去|要去|出國|旅行|工作|旅遊|出遊))/iu.test(part.slice(match.index + match[0].length))) continue;
        const assertionType = assertion(part, match);
        const list = evidence[assertionType];
        if (list && list.length < 3 && !list.includes(match[0])) list.push(match[0]);
      }
    }
    return [key, evidence];
  }));
}

const pathways = {
  confusion: {
    name: '譫妄或其他急性腦功能變化', source: 'delirium',
    clarify: '和原本認知相比，起病有多快？注意力與清醒程度是否在一天內波動？',
    workup: '向照顧者核對原本認知狀態，檢查生命徵象、血氧、血糖與神經學徵象，依情境評估感染、代謝及藥物因素。適用時使用 4AT。',
    treatment: '若確認譫妄，優先處理誘發病因，協助定向，提供熟悉的人與環境，並依狀況處理疼痛、脫水與感官障礙。',
  },
  withdrawal: {
    name: '酒精戒斷或其他物質相關狀態', source: 'alcohol',
    clarify: '平常飲酒量、最後一次飲酒及減量時點？以往是否有戒斷抽搐或譫妄？',
    workup: '檢查生命徵象、清醒程度及神經學徵象，核對酒精與鎮靜藥物使用、近期減停及合併疾病。',
    treatment: '疑似急性酒精戒斷時，依嚴重度及併發症風險安排醫療監測與戒斷治療，並銜接成癮照護。',
  },
  mania: {
    name: '躁期或輕躁期', source: 'bipolar',
    clarify: '相較平時，睡得少是否仍有精神？持續多久？活動、判斷、花費與功能改變到什麼程度？',
    workup: '取得旁證與情緒病程，核對抗憂鬱劑、類固醇、刺激物，以及甲狀腺等可能影響情緒的病因。',
    treatment: '若評估支持躁期，安排精神科處置並檢視促發因子。成人可依病史與身體狀況討論抗躁治療，並與患者及家屬協調睡眠與活動安排。',
  },
  psychosis: {
    name: '精神病性症候群', source: 'psychosis',
    clarify: '現實檢驗和功能有何變化？有無命令性內容、執行意圖、情緒發作、意識變化或物質使用？',
    workup: '確認初發或復發、症狀與情緒或物質暴露的時間關係；配合身體與神經學檢查及家屬旁證。',
    treatment: '若確認成人初發精神病，及早連結精神科照護，與個案討論抗精神病藥物、個別認知行為治療及家庭介入。',
  },
  depression: {
    name: '憂鬱發作或壓力相關情緒反應', source: 'depression',
    clarify: '低落或失去興趣持續多久？日常功能、食慾及睡眠有何改變？過往有無躁期或輕躁期？',
    workup: '重建發作時間軸，核對近期壓力、睡眠、功能、物質或藥物變化，以及可能的身體病因。',
    treatment: '若支持成人單極憂鬱，依嚴重度、功能與偏好討論心理治療（如行為活化或 CBT）與藥物選項。先釐清雙相病史。',
  },
  anxiety: {
    name: '焦慮或恐慌相關症候群', source: 'anxiety',
    clarify: '焦慮為持續擔憂或突發達高峰？有何誘因、迴避與功能影響？',
    workup: '核對咖啡因、其他刺激物及用藥。依身體症狀與檢查結果評估可能的心肺、內分泌等病因。',
    treatment: '若確認成人焦慮或恐慌疾患，可依功能影響與本人偏好討論心理教育、認知行為治療與藥物選項。',
  },
};

export function evaluateLocal(scenario) {
  const evidence = collect(String(scenario).normalize('NFKC'));
  const has = (...keys) => keys.some(key => evidence[key].present.length);
  const quotes = (keys, state = 'present') => [...new Set(keys.flatMap(key => evidence[key][state]))]
    .slice(0, 5).map(value => '「' + value + '」').join('、');
  const flags = [];
  const differential = [];
  const questions = [];
  const workup = [];
  const treatment = [];
  const sources = new Set();

  function flag(level, name, keys, action, source) {
    flags.push({level, name, evidence: quotes(keys), action});
    if (source) sources.add(source);
  }
  function pathway(id, keys) {
    const item = pathways[id];
    const counter = quotes(keys, 'negative');
    differential.push({
      name: item.name, supporting: quotes(keys),
      against: counter ? '情境也有否定陳述涉及' + counter + '，請對照病程與陳述者。' : '尚缺足以排除或區分此診斷的資料。',
      clarify: item.clarify,
    });
    questions.push(item.clarify);
    workup.push(item.workup);
    treatment.push(item.treatment);
    sources.add(item.source);
  }

  const mania = has('maniaCore') || (has('sleep') && has('energy', 'activation'));
  const alcohol = has('severeWithdrawal') || (has('withdrawal') && has('withdrawalSign', 'confusion', 'unstable', 'psychosis'));
  const emergencyCare = '立即在場評估並啟動急診或院內急救流程，交接症狀起始時間與目前生命徵象。';
  if (has('unstable')) flag('immediate', '急性身體或神經學警訊', ['unstable'], emergencyCare);
  if (has('overdose')) flag('immediate', '可能藥物過量或中毒', ['overdose'], '立即聯繫急診或毒物醫療資源，依現場流程維持生命徵象並核對可能暴露物、時間與已接受處置。');
  if (has('attempt', 'suicidePlan') || (has('suicide', 'selfHarm') && has('plan'))) {
    flag('immediate', '自殺企圖、意圖或計畫線索', ['attempt', 'suicidePlan', 'suicide', 'plan'],
      '立即當面核對近期行為、當下意圖與安全。若可能有立即危險，安排專人陪同、啟動緊急支援並交接急診。', 'selfharm');
  } else if (has('suicide', 'selfHarm')) {
    flag('urgent', '自殺或自傷相關陳述', ['suicide', 'selfHarm'], '本次接觸即直接詢問當下意圖、計畫、可近性、近期行為與支持者；若有迫切危險或身體傷害，立即啟動急診處置。', 'selfharm');
  }
  if (has('dangerOthers', 'commands')) flag('immediate', '可能傷人或危險命令性內容', ['dangerOthers', 'commands'],
    '立即當面辨明目標、意圖、行動可能性與現場安全；需要時動員團隊，保護可能受影響者並安排緊急處置。');
  if (has('fever') && has('rigidity')) flag('immediate', '發燒合併肌肉或神經學異常', ['fever', 'rigidity'],
    '立即評估生命徵象與近期藥物變更，啟動醫療急症鑑別及處置。');
  if (has('catatonia')) {
    const compromised = has('impairedIntake', 'fever', 'unstable');
    flag(compromised ? 'immediate' : 'urgent', '可能緊張症或明顯動作異常', ['catatonia', 'impairedIntake', 'fever'],
      '當面評估意識、活動、吞嚥與水分狀態，安排醫療及精神科評估。若進食飲水受限或有生理不穩，立即處理身體併發症。');
  }
  if (has('confusion') || has('severeWithdrawal')) {
    const acuteConfusion = has('acute', 'fever', 'unstable', 'severeWithdrawal', 'withdrawal');
    flag(acuteConfusion ? 'immediate' : 'urgent', '意識、注意力或定向變化', ['confusion', 'severeWithdrawal', 'fever'],
      acuteConfusion ? '立即評估急性身體病因與生命徵象，安排急診或院內急性醫療評估。' : '儘速取得基線與旁證，檢查注意力、意識和生命徵象；如確為新發或波動，立即安排急性醫療評估。', 'delirium');
    pathway('confusion', ['confusion', 'severeWithdrawal']);
    if (has('fever')) {
      differential.push({
        name: '譫妄可能誘因：感染或全身性病變', supporting: quotes(['fever', 'confusion']),
        against: '發燒可見於多種病因，尚需檢查確認感染來源。',
        clarify: '有無局部感染症狀、近期手術、脫水或器官功能變化？',
      });
      workup.push('因有發燒線索，優先重測生命徵象、檢查感染來源與灌流狀態，依發現安排相關檢驗並評估是否有嚴重感染。');
    }
    if (has('newMedication')) {
      differential.push({
        name: '譫妄可能誘因：藥物不良反應或交互作用', supporting: quotes(['newMedication', 'confusion']),
        against: '藥物變動與症狀的先後、累積暴露和其他急性病因均需核實。',
        clarify: '核對新藥成分、實際服用時間及劑量變化。混亂先出現還是先改藥？',
      });
      workup.push('同步取得完整藥袋或處方，核對新增藥品、鎮靜與抗膽鹼負荷、交互作用及腎肝功能，與藥師或原處方醫師確認。');
    }
  }
  if (alcohol) {
    const complicated = has('severeWithdrawal', 'confusion', 'unstable');
    flag(complicated ? 'immediate' : 'urgent', '疑似酒精戒斷', ['withdrawal', 'withdrawalSign', 'severeWithdrawal'],
      complicated ? '有嚴重戒斷或其他急症的可能，立即轉急診或啟動院內急性醫療評估。' : '當日評估戒斷、生命徵象與既往併發症，決定是否需住院監測。', 'alcohol');
    pathway('withdrawal', ['severeWithdrawal', 'withdrawal', 'withdrawalSign']);
  }
  if (has('postpartum') && (mania || has('psychosis', 'confusion'))) {
    flag('immediate', '產後合併精神狀態變化', ['postpartum', 'maniaCore', 'psychosis', 'confusion'],
      '立即安排母親的精神科與身體評估，同步確認嬰兒照護、現場支持和母嬰安全。');
  }
  if (mania) {
    flag('urgent', '可能躁期或顯著活化', ['maniaCore', 'sleep', 'energy', 'activation'],
      '儘速評估現實檢驗、衝動行為、照顧自己的能力，以及所需支持或照護層級。', 'bipolar');
    pathway('mania', ['maniaCore', 'sleep', 'energy', 'activation']);
  }
  if (has('psychosis', 'commands')) {
    flag('urgent', '精神病性經驗待釐清', ['psychosis', 'commands'], '確認是否初發或近期惡化，儘速評估內容、困擾、行動意圖、身體病因與當下安全。', 'psychosis');
    pathway('psychosis', ['psychosis', 'commands']);
  }
  if ((mania || has('psychosis', 'commands')) && has('activatingExposure')) {
    const symptomKeys = mania ? ['maniaCore', 'sleep', 'energy', 'activation'] : ['psychosis', 'commands'];
    const clarify = '症狀與開始用藥、加量或物質使用的先後為何？未暴露期間有無類似發作？';
    differential.push({
      name: mania ? '藥物或物質相關的情緒活化' : '藥物或物質相關的精神病性症狀',
      supporting: quotes(['activatingExposure', ...symptomKeys]),
      against: '僅就暴露與症狀並存提出鑑別，仍需時間關係、過去發作及其他病因的資料。',
      clarify,
    });
    questions.push(clarify);
    workup.push('核對實際用量、最近調整、暴露時點、同用物質與症狀軌跡；與個案及原處方醫師核對藥史。');
  }
  if (has('depression')) pathway('depression', ['depression']);
  if (has('anxiety')) pathway('anxiety', ['anxiety']);

  const historicalHarm = quotes(['suicide', 'selfHarm', 'attempt', 'overdose', 'dangerOthers'], 'history');
  if (historicalHarm) questions.unshift('情境提到既往的' + historicalHarm + '。請核對發生時間、後續處置、近期變化與目前意圖。');
  questions.push('直接詢問當下自傷、傷人、受傷害的可能，以及可聯繫的支持者。', '補齊尚未記載的年齡、既往發作、平時功能、用藥或物質使用。能否取得家屬或照護團隊旁證？');
  if (!workup.length) workup.push('建立時間軸並完成精神狀態與身體評估，依主訴、理學檢查及近期用藥決定檢驗。');
  if (!treatment.length) treatment.push('先與個案確認主要困擾和照護目標，補足病史與身體評估後再商議具體治療。');
  flags.sort((a, b) => Number(b.level === 'immediate') - Number(a.level === 'immediate'));
  const urgency = flags[0]?.level ?? 'undetermined';
  const redFlags = flags.map(({name, evidence, action}) => ({name, evidence, action}));
  const immediate = [...new Set(flags.filter(item => item.level === urgency).map(item => item.action))];
  if (!immediate.length) immediate.push('本次接觸先確認生命徵象、精神狀態及當下安全，依直接評估決定處置時效。');
  const followUp = urgency === 'immediate'
    ? ['先完成緊急處置與團隊交接，確認接手單位、後續照護安排及聯絡方式。']
    : ['依面談、功能及支持情況議定再評估時間。和個案及支持者約定哪些變化需要提早回診或尋求急診協助。'];
  if (urgency === 'immediate' && treatment.length)
    treatment.unshift('先完成上述緊急評估與處置，情況穩定後再討論後續治療。');
  const names = differential.map(item => item.name);
  return {
    summary: names.length ? '本機文字規則辨識到可進一步評估的方向：' + names.join('、') + '。請核對原文、病程與當面檢查。'
      : '本機文字規則尚無足夠的症候線索提出診斷方向。請補充主訴、病程、功能及精神狀態。',
    urgency,
    urgencyReason: urgency === 'undetermined' ? '僅憑目前文字無法決定處置時效；未觸發規則仍須直接評估急症與安全。'
      : '情境包含「' + flags[0].name + '」相關文字，需核對陳述者與時間，並依現場評估決定照護。',
    redFlags, differential, questions, workup,
    management: {immediate, treatment, followUp}, sources: [...sources],
  };
}
