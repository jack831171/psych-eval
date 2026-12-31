// Bilingual cue matching for a clinician's first pass. Missing cues never establish safety.
// Recognize a change or recent use and the substance in the same phrase. A drug
// name alone often appears in history, counseling, or an unrelated medication list.
const activatingAgent = String.raw`(?:抗(?:憂|抑)鬱(?:劑|藥)|類固醇|刺激(?:物|劑)|興奮劑|安非他命|古柯鹼|可卡因|大麻|(?:anti[- ]?depressants?|SSRIs?|SNRIs?|corticosteroids?|steroids?|predniso(?:ne|lone)|dexamethasone|stimulants?|(?:meth)?amphetamines?|cocaine|cannabis|marijuana|sertraline|fluoxetine|escitalopram|venlafaxine)\b)`;
const antipsychotic = String.raw`(?:抗精神病(?:藥物|藥|劑)|安立復|思樂康|理思必妥|好度|(?:antipsychotics?|neuroleptics?|aripiprazole|risperidone|haloperidol|olanzapine|lurasidone|cariprazine|paliperidone|brexpiprazole|Abilify|Haldol)\b)`;
const anyMedication = String.raw`(?:${activatingAgent}|[\u4e00-\u9fff]{0,4}(?:藥物|藥劑|藥)|(?:medication|medicine|drug|antihistamine|anticholinergic|sedative|sleeping pill)s?\b)`;
function exposurePattern(agent) {
  const change = String.raw`(?:開始(?:服用|使用|施打|吸食)?|(?:最近|近期|昨[天晚]|今天)(?:服用|使用|吸食)|新增|剛開(?:始)?|提高|調高|增加|調升|上調|調整|新開(?:始)?(?:服用)?|加(?:重|大)(?:了)?(?:劑量)?|加用)(?:一種|一款|一個)?\s*`;
  const start = String.raw`\b(?:started|initiated|added|increased|raised|up[- ]?titrated|titrated up|began|(?:recently|just) (?:used|took|smoked))\s+(?:(?:taking|using|smoking|the|a|an|new|dose of)\s+){0,4}`;
  const after = String.raw`\s*(?:(?:剛|最近|近期)?(?:加量|加藥)|(?:的)?劑量(?:增加|調高|提高|上調|調升|加倍)|(?:dose\s+)?(?:was\s+)?(?:started|added|increased|raised|up[- ]?titrated)|(?:use|exposure)\s+(?:today|yesterday|last (?:night|week)))`;
  return new RegExp('(?:' + change + '|' + start + ')' + agent + '|' + agent + after, 'gi');
}

const cues = {
  suicide: /(?:想|準備|打算|決定|很想|就要|決心)(?:要)?(?:結束|了結)(?:自己|我自己|我)(?:的)?(?:生命|性命|人生)|自殺(?:意念|意圖|念頭|想法)?|輕生|尋短|不想活(?:了|下去)?|想死|活著沒(?:有)?意思|希望(?:自己)?(?:就這樣|睡著(?:後|就)?|一覺睡去)?(?:死去|不要(?:再)?醒來|不用(?:再)?醒來|再也不醒來)|想(?:一睡|睡著)不醒|被動(?:的)?死(?:亡)?(?:願望|念頭)|死亡願望|passive (?:death wish|wish (?:for death|to die))|\bsuicid(?:al(?:ity)?|e)\b|\bSI\b|wish(?:es)? (?:to (?:be dead|die)|not to wake up)|want(?:s)? to (?:die|end (?:my|his|her|their) life|kill (?:my|him|her|them)self)|better off dead|(?:do(?:es)? not|don[’']t|doesn[’']t) want to (?:live|wake up)/gi,
  selfHarm: /自傷|自殘|self[- ](?:harm(?:ed|ing)?|injur(?:y|ed))\b/gi,
  suicidePlan: /\b(?:SI|suicidal (?:thoughts|ideation)) with (?:intent|(?:an? )?(?:specific )?plan)\b|(?:打算|計畫|計劃|決定|決心|下定決心|準備|就要|要在|(?:今天|今日|今晚|明天|現在|待會|等等|回去後)(?:就)?要)(?:(?:今晚|今天|今日|明天|現在|此刻|待會兒?|回家後|離開(?:診間|醫院)後|一回家|稍後|立刻|立即|馬上|已經|已|就|將|要|在|會|親手|真的|直接|去|把|來)){0,7}(?:自殺|(?:結束|了結)(?:(?:我自己|自己|我)(?:的)?)?(?:生命|性命|人生)(?!教育|課程|支持|維持|徵象|週期|周期|保險|倫理|故事|科學|議題)|輕生|尋短)|(?:自殺|輕生)(?:的)?(?:計畫|計劃|意圖)|寫(?:了|好)?遺書|交代後事|\b(?:suicid(?:e|al) (?:plan|intent)|(?:plan(?:s|ning)?|intend(?:s)?|going|determined|resolved|made up (?:my|his|her|their) mind) to (?:kill (?:my|him|her|them)self|end (?:my|his|her|their) life|die)|(?:wrote|written) (?:a )?suicide note)\b/gi,
  unsafe: /(?:無法|不能|難以|沒有把握)(?:維持|確保|保證|保持)(?:自己(?:的)?|本身的)?安全|\b(?:(?:cannot|can[’']t|unable to) (?:stay safe|keep (?:myself|himself|herself|themselves) safe))\b/gi,
  farewell: /(?:傳送|發了|寄出|傳了|留下|寫下|寫了)(?:多封|一封|多則|一則|多個)?(?:告別|道別)(?:信|訊息|留言|簡訊)|(?:一一|逐一)(?:向親友|向家人)?(?:道別|告別)|\b(?:goodbye|farewell) (?:messages?|letters?|notes?|texts?)\b/gi,
  belongings: /(?:把|將)(?:珍愛|珍藏|珍貴|重要|心愛)(?:的)?(?:物品|東西|財物)[^，,。;；]{0,10}(?:送出|送人|分送|分給)|\b(?:gave|giving) away (?:all |some |his |her |their |my |important |prized |valuable )*(?:possessions|belongings)\b/gi,
  attempt: /自殺未遂|輕生未遂|(?:試圖|嘗試)(?:自殺|輕生)|\b(?:attempted suicide|suicide attempt|attempted to (?:kill (?:my|him|her|them)self|end (?:my|his|her|their) life))\b/gi,
  plan: /(?<!沒)(?:有|已有)(?:個|一個)?(?:計畫|計劃)|(?:已)?(?:訂下|訂好|擬定|擬好|做好|定好)(?:今晚|今天|明天|具體|明確)?(?:的)?(?:計畫|計劃)|已有(?:具體|明確)?(?:計畫|計劃)|(?<!沒)(?:有|具)(?:具體|明確)(?:的)?(?:計畫|計劃)|\b(?:has|have|with) (?:an? )?(?:specific |concrete |active |clear )?plan\b/gi,
  dangerOthers: /(?:要|想|打算|揚言|威脅|準備)(?:去)?(?:殺|傷害|攻擊|打死)(?:人|他|她|家人|別人|同事|鄰居|父|母|妻|兒|對方)|持(?:刀|械)威脅|正在(?:毆打|攻擊)|想殺人|殺人意(?:念|圖)|傷人(?:意念|意圖|計畫)|他殺意念|\bhomicidal(?: ideation| intent)?\b|\bHI\b|\b(?:threaten(?:s|ed|ing)?|intend(?:s)?|plan(?:s|ning)?|want(?:s)?) to (?:kill|attack|hurt) (?!myself|himself|herself|themselves)\w+/gi,
  commands: /(?:聲音|幻聽)[^，,。;；]{0,12}(?:叫|命令|要求)[^，,。;；]{0,7}(?:傷害|自殺|去死|殺人|動手)|\b(?:voices?|command hallucinations?) (?:are )?(?:telling|tells?|ordering|orders?|commanding) .{0,22}?(?:harm|kill|hurt)\b/gi,
  overdose: /(?:藥物|服藥|吞藥|吃藥)過量|(?:過量|超量)(?:服用|服藥|吞服|用藥)|(?:吞(?:了|下)|吃了|服下)(?:(?:大量|很多)|(?:一整|整|一大)(?:瓶|盒|把|包))(?:的)?(?:安眠藥|藥|藥物)|\boverdos(?:e[ds]?|ing)\b|\bself[- ]poison(?:ed|ing)\b|\b(?:swallowed|took) (?:a |an? (?:entire|whole) |the whole )(?:bottle|handful) of (?:pills|tablets|medication)\b/gi,
  unstable: /意識不清|失去意識|(?:無法|難以)(?:喚醒|叫醒)|叫不醒|昏迷|抽搐|癲癇(?:發作|持續狀態)|(?:新發|劇烈|突然)(?:胸痛|偏癱)|呼吸(?:抑制|窘迫)|嚴重呼吸困難|生命徵象不穩|\b(?:unconscious|unresponsive|not respons(?:ive|ing) to (?:voice|pain)|shallow breathing|seizures?|convuls(?:ing|ions?)|severe (?:dyspn(?:oe|e)a|chest pain)|respiratory (?:depression|distress)|unstable vital signs|cannot be (?:roused|awakened))\b/gi,
  confusion: /意識(?:混亂|變化|改變|波動|起伏|時清時亂)|(?:意識|注意力|清醒程度)(?:忽好忽壞|時好時壞)|(?:注意力|警醒度|清醒程度)(?:明顯)?(?:波動|起伏)|定向(?:力)?(?:障礙|混亂)|認(?:不[得出]|不得)(?:家人|家裡)|注意力(?:忽好忽壞|時好時壞|忽高忽低)|(?:搞|分|弄)不清(?:時間|地點|人事時地)|(?:急性|突然|新發)(?:精神|認知|意識)?(?:混亂|錯亂)|譫妄|\b(?:delirium|disorient(?:ed|ation)|confus(?:ed|ion)|fluctuating (?:attention|alertness|consciousness)|altered mental status)\b/gi,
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
  sleepDifficulty: /失眠|睡不(?:著|好)|難以入睡|睡眠(?:不足|中斷|斷續)|睡得(?:不好|很差|很少)|睡眠時間(?:短|減少)|\b(?:insomnia|poor sleep|sleep(?:ing)? poorly|slept poorly|sleepless nights?|interrupted sleep|broken sleep|trouble (?:falling |staying )?asleep|difficulty sleeping|cannot sleep|can[’']t sleep|not sleeping (?:well|enough))\b/gi,
  fatigue: /疲(?:倦|憊|累|乏)|很累|白天嗜睡|沒精神|\b(?:fatigued?|exhaust(?:ed|ion)|tired(?:ness)?|sleepy|daytime sleepiness)\b/gi,
  activation: /話(?:量|明顯)?變多|話量增加|話多|話講不完|語速(?:快|加快)|滔滔不絕|思緒奔(?:逸|馳)|衝動(?:消費|購物|花錢)|揮霍|誇大|\b(?:pressured speech|racing thoughts|overspending|spending spree|talkative)\b/gi,
  psychosis: /幻(?:聽|視|覺)|妄想|聽(?:見|到)(?:有)?(?:[^，,。;；]{0,5})?(?:有人|聲音|聲響)[^，,。;；]{0,6}(?:叫|罵|說話|說|命令)|\b(?:hallucinat(?:es?|ing|ions?)|delusions?|paranoi[ad]|hears? voices|hearing voices|psychosis|psychotic symptoms)\b/gi,
  threatReport: /(?:被|受到)(?:鄰居|別人|同事|他人|人)?(?:跟蹤|監視|監控|監聽)|(?:鄰居|有人|同事)[^，,。;；]{0,12}(?:監視|監控|監聽|安裝攝影機|偷錄|跟蹤)|\b(?:neighbors?|neighbours?|someone|people|coworkers?) (?:are |is |have been |were )?(?:recording|watching|tracking|following|spying on|monitoring) (?:her|him|me|them)|\b(?:being (?:watched|monitored|tracked|recorded|followed)|under surveillance|(?:stalking|monitoring) (?:her|him|me|them)|(?:threatening|harassing) (?:messages?|texts?)|(?:a |the )?camera (?:has been |was )?(?:placed|installed|hidden) (?:outside|inside|in|on) (?:her|my|his|their))\b/gi,
  corroboration: /(?:警方|監視器|影像|簡訊|錄影|證人)(?:已經|已|可以)?(?:證實|確認|證明)|(?:警方|警方紀錄|目擊者)(?:也)?(?:記錄|見到|目擊)|\b(?:police|witness(?:es)?|video|records?|footage) (?:independently )?(?:confirm(?:ed|s)?|verif(?:y|ied)|corroborat(?:e|ed|es))\b/gi,
  anxiety: /焦慮|恐慌|擔(?:心|憂)(?:過度|太多|停不下來)|過度(?:擔心|擔憂)|\b(?:anxi(?:ety|ous)|panic (?:attacks?|episodes?)|excessive worry|uncontrollable worry)\b/gi,
  grief: /喪親|喪偶|親人(?:去世|離世|過世)|(?:母親|父親|丈夫|太太|伴侶|配偶|媽媽|爸爸)(?:最近|剛|已)?(?:去世|過世|離世|病逝)|\b(?:bereave(?:d|ment)|grieving|widowed|(?:mother|father|husband|wife|partner|child) (?:died|passed away)|death of (?:her|his|their|my) (?:mother|father|husband|wife|partner|child))\b/gi,
  intrusions: /(?:不想要|不受歡迎|令人害怕|違背意願)的(?:傷害|可怕|侵入性)?(?:畫面|意象|念頭|想法)|(?:腦中|反覆|突然)(?:反覆)?(?:浮現|閃過)[^，,。；;]{0,24}(?:畫面|念頭|想法)|(?:侵入(?:性|式)?|闖入(?:性)?)(?:的)?(?:想法|念頭|畫面|影像|意象)|違背(?:自己|本人)?(?:意願|價值)的(?:念頭|想法)|\b(?:intrusive|unwanted|ego[- ]dystonic) (?:thoughts?|images?|impulses?)\b/gi,
  infantHarm: /(?:傷害|傷到|傷了|傷及)(?:自己的|她的|我的|到)?(?:孩子|小孩|嬰兒|寶寶)|\b(?:harming|hurting|harm|hurt)(?:ing)? (?:the |her |my |their |his )?(?:baby|infant|newborn)\b/gi,
  infantIntent: /(?:有意|打算|決定|準備|想要)(?:去)?(?:傷害|攻擊)(?:自己的|她的|我的)?(?:孩子|小孩|嬰兒|寶寶)|\b(?:intends?|plans?|wants?) to (?:harm|hurt|attack) (?:the |her |my |their |his )?(?:baby|infant|newborn)\b/gi,
  motorRestless: /靜坐不能|坐立難安|坐不住|無法靜坐|不停(?:來回)?(?:走動|踱步)|來回踱步|\b(?:akathisia|(?:cannot|can[’']t|unable to) (?:sit|stay) still|inner restlessness|pacing|urge to move)\b/gi,
  antipsychoticChange: exposurePattern(antipsychotic),
  activatingExposure: exposurePattern(activatingAgent),
  newMedication: exposurePattern(anyMedication),
  postpartum: /產後|剛生產|\b(?:postpartum|postnatal|recently gave birth)\b/gi,
};
const absoluteBreak = /[。！？!?；;\n]|(?<!\d)\.(?!\d)|(?:然而|不過|但是|但|可是)|\b(?:but|however|although|yet)\b/gi;
const subject = /家族史|家族病史|family history|\bFHx\b|\b(?:father|mother|brother|sister|wife|husband|son|daughter)(?:['’]s)?\b|父親|母親|爸爸|媽媽|哥哥|姐姐|太太|丈夫|女兒|兒子|兄長/gi;
const collateralReporter = /(?:家屬|家人|照顧者|伴侶|配偶|妻子|母親|父親|太太|丈夫|女兒|兒子)(?:則|也|另)?(?:說|述|表示|補充|觀察|發現|提到|轉述)|(?:據|依)(?:家屬|家人|伴侶)|\b(?:family|partner|spouse|wife|father|mother|husband|carer|caregiver|sister|son|daughter) (?:reports?|noted?|states?|says?|found|observed)|\bper (?:(?:her|his|their|the) )?(?:family|partner|spouse|wife|father|mother|husband|carer|caregiver)\b/iu;
const patientOrReporter = /個案|患者|病人|案主|本人|表示|發現|轉述|說|提到|觀察|描述|\b(?:patient|reports?|states?|says?|observed|notes?|found|per \w+)\b/gi;
const negative = /否認|從未|並無|並未|不曾|沒有|無(?!法)|未(?:有|見|出現|發生|提及)|未問及|未評估|不會|不願|不想要|不想(?=再?自殺)|不(?:再)?(?=自殺|輕生|尋短)|\b(?:denies|deny|denied|denying|negative for|without|never|no(?: evidence of| signs? of| thoughts? of)?|not(?: currently)?|hasn't|doesn't|didn't|isn't)\b/gi;
const historical = /既往|過去|以前|曾(?:經|有|因|出現|發生|於|在)?|多年前|[一二兩三四五六七八九十\d]+年前|童年|青少年時|\b(?:history of|hx of|hx|historical|previous(?:ly)?|remote|in childhood|years? ago|as a (?:teen|child)|used to)\b/gi;
const current = /目前|當下|現(?:在|有|正)|如今|今天|今日|昨[天晚]|此刻|這次|此次|近(?:日|期)|\b(?:now|currently|today|tonight|yesterday|this (?:time|week|morning)|recent(?:ly)?)\b/gi;
const possible = /未評估|未確認|尚未|是否|有無|(?:尚)?未(?:詢問|問及|評估|釐清)|待(?:排除|確認)|\b(?:screen(?:ing)? for|rule out|r\/o|query|asked about|assess for)\b/gi;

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
    for (const match of sentence.matchAll(/[^,，]+/gu)) {
      const fragment = match[0].trim();
      if (!fragment) continue;
      const previous = results.at(-1);
      const listed = fragment.replace(/^(?:or |and |以及|或是|或|及|和)/iu, '').split(/\s+(?:and|or)\s+|以及|或是|或|及|和|、/iu)
        .every(item => /^(?:SI|HI|AVH|suicidal ideation|homicidal ideation|hallucinations?|delusions?|depression|anxiety|mania|psychosis|euphoria|elevated mood|mood elevation|grandiosity|pressured speech|increased (?:energy|activity)|racing thoughts|paranoia|fever|rigidity|insomnia|fatigue|tiredness|自殺意念|他殺意念|自傷|幻聽|幻視|幻覺|妄想|躁症|憂鬱|焦慮)[.。 ]*$/iu.test(item.trim()));
      const start = match.index + match[0].indexOf(fragment);
      const end = start + fragment.length;
      if (previous && listed && lastIndex(previous.text, negative) >= 0) {
        previous.text = sentence.slice(previous.start, end);
        previous.quote = sentence.slice(previous.contextStart, end);
        continue;
      }
      // Carry a short attribution/time preface across a comma into the evidence quote.
      const attributedIntro = previous && (/(?:表示|補充|另述|轉述|觀察到|reports?|says?|states?)$/iu.test(previous.text.trim()) || /^per (?:.{1,10} )?(?:spouse|partner|family|wife|husband|parent|mother|father|carer|caregiver)$/iu.test(previous.text));
      const contextStart = previous && previous.text.length < 55 &&
        (collateralReporter.test(previous.text) || /^(?:產後|近|最近|昨天|今天|昨晚|目前|自從|自昨|家屬表示|(?:today|yesterday|this week|since|postpartum|at follow-up)\b)/iu.test(previous.text)) &&
        (attributedIntro || !/^(?:患者|病人|個案|本人|\b(?:patient|he|she) (?:denies|says|reports))/iu.test(fragment)) ? previous.start : start;
      results.push({start, contextStart, text: fragment, quote: sentence.slice(contextStart, end)});
    }
    return results;
  });
}

function assertion(clause, match) {
  const before = clause.slice(0, match.index);
  const after = clause.slice(match.index + match[0].length);
  // A death in the family sets the context for the patient's next symptoms.
  const griefEnds = lastIndex(before, cues.grief);
  const family = lastIndex(before, subject);
  const familyDescribesSelf = family > griefEnds;
  if ((familyDescribesSelf && family > lastIndex(before, patientOrReporter)) || /^(?:家族史|家族病史)/u.test(after)) return 'other';
  if (/(?:並不|不|不是|不願意|並非)$/.test(before) && /^(?:想死|想要|想結束|想了結|打算|想去|決定|希望)/.test(match[0])) return 'negative';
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
  const newAssertion = lastIndex(before, /(?:又|仍|卻)(?:出現|表示|說|有)|仍有|並出現|並有|\b(?:endorses?|reports?|describes?|develop(?:ed|s)|admits?|now has|and (?:has|is|had|became|began|begins|started|made|took|hears?|experiences?|shows?))\b/gi);
  if (lastIndex(before, possible) > newAssertion || /^\s*[:：]?\s*(?:未(?:問及|評估|確認)|不(?:詳|明)|unknown|unclear|not assessed)/iu.test(after)) return 'unknown';
  if (lastIndex(before, negative) > newAssertion || /^\s*[:：]?\s*(?:否認|陰性|皆無|均無|\(-\)|(?:is |are )?(?:denied|absent|negative)\b)/iu.test(after)) return 'negative';
  return 'present';
}

const observationDomains = {
  suicide: '自殺或死亡想法', selfHarm: '自傷', suicidePlan: '意圖與準備', attempt: '近期或既往行為', plan: '陳述的計畫',
  dangerOthers: '他人安全', commands: '命令性經驗', overdose: '可能中毒', unstable: '生理狀態',
  confusion: '注意力與定向', fever: '身體症狀', rigidity: '動作與肌張力', catatonia: '動作表現',
  impairedIntake: '進食與飲水', withdrawal: '酒精暴露', withdrawalSign: '戒斷相關線索', severeWithdrawal: '戒斷併發症',
  depression: '情緒與興趣', maniaCore: '情緒與活動', sleep: '睡眠', energy: '精力', activation: '語言與活動',
  psychosis: '感知與思考內容', anxiety: '焦慮', activatingExposure: '物質或用藥變化', newMedication: '用藥變化',
  postpartum: '產後時序', grief: '喪親情境', intrusions: '侵入性經驗', infantHarm: '嬰兒安全相關想法',
  unsafe: '當下安全', farewell: '近期道別行為', belongings: '近期行為變化',
  sleepDifficulty: '睡眠困難', fatigue: '疲倦或日間嗜睡', threatReport: '陳述的外界威脅', corroboration: '題幹所述旁證', infantIntent: '行動意圖', motorRestless: '主觀或外顯躁動', antipsychoticChange: '抗精神病藥變化',
};
const states = {present: 'reported', negative: 'denied', history: 'historical', unknown: 'uncertain'};
const detailedHarm = /(?:吊|割腕|跳樓|燒炭|吞了|吞下|吞服|吃了|服下).{0,12}(?:瓶|盒|把|包|錠|顆|藥)|(?:割腕|跳樓|燒炭|持刀)|\b(?:handful|bottle|tablets?|rope|knife|firearm|gun|bridge|hanging|shoot(?:ing)?|cut(?:ting)? (?:his|her|my) wrist)\b/iu;

function collect(text) {
  const evidence = {};
  const observations = [];
  const parts = clauses(text);
  for (const [key, regex] of Object.entries(cues)) {
    const bucket = {present: [], negative: [], history: []};
    for (const {text: raw, quote} of parts) {
      const part = raw.normalize('NFKC');
      for (const match of part.matchAll(regex)) {
        if (/^(?:si|hi)$/iu.test(match[0]) && match[0] !== match[0].toUpperCase()) continue;
        if (key === 'plan' && /^(?:\s+(?:for|to|about)|(?:去|要去|出國|旅行|工作|旅遊|出遊))/iu.test(part.slice(match.index + match[0].length))) continue;
        const state = assertion(part, match);
        const list = bucket[state];
        const fallback = key === 'overdose' ? '疑似過量暴露，細節見原文' : '原文提及傷害行為，細節請直接核對';
        const verbatim = raw.includes(match[0]) ? match[0] : raw;
        const label = detailedHarm.test(verbatim) ? fallback : verbatim;
        if (list && list.length < 3 && !list.includes(label)) list.push(label);
        if (!states[state] || !observationDomains[key] || detailedHarm.test(quote) || quote.length > 240) continue;
        const status = state === 'present' && collateralReporter.test(quote) ? 'collateral' : states[state];
        if (!observations.some(item => item.quote === quote && item.status === status)) {
          observations.push({domain: observationDomains[key], quote, status});
        }
      }
    }
    evidence[key] = bucket;
  }
  return {evidence, observations};
}

// Each item links the discriminating question to its decision and monitoring conditions.
const reviewPoints = {
  poisoning: {
    question: '目前的呼吸、意識、生命徵象如何？可能暴露發生在何時？',
    why: '狀態不穩或近期過量需要立即醫療處置，不能等待完整精神科訪談。',
  },
  medical: {
    question: '目前呼吸、意識、體溫、生命徵象與神經學檢查有何異常？',
    why: '先辨識需急救的身體病因、嚴重藥物反應或戒斷併發症，決定當下的醫療處置。',
  },
  immediateHarm: {
    question: '此刻是否仍有行動意圖、近期準備或已受傷？誰能在場協助維持安全？',
    why: '現在的意圖、行為、身體狀態與可動員的支持會改變急診交接和陪同安排。',
  },
  harm: {
    question: '這些想法停在希望消失或不醒來，還是已出現現在的意圖、計畫或準備？',
    why: '需把死亡願望、主動意念與近期行為分開，才能決定本次面談的安全處置與追蹤。',
  },
  otherSafety: {
    question: '是否想照這些內容行動？目前能否控制衝動，現場有哪些人需要保護？',
    why: '命令內容、本人意圖、可控制性與可取得的支援共同影響現場安全安排。',
  },
  delirium: {
    question: '和昨天或最近一次清楚時相比，注意力、清醒程度和生命徵象有何變化？',
    why: '急起、波動的注意力或意識改變應優先找可逆身體誘因。基線功能需直接向照護者核對。',
  },
  postpartum: {
    question: '她如何理解這些經驗？有沒有外來的命令、確信必須行動的信念，或照顧嬰兒已有困難？',
    why: '現實檢驗、睡眠、意圖、照護能力及可在場的支持者，決定母嬰即刻照護安排。',
  },
  intrusions: {
    question: '這是令她害怕、希望能擺脫的侵入性念頭，還是她相信或打算執行的事？',
    why: '意念的性質、病識感、意圖及行為可幫助區分強迫相關症狀、現實檢驗改變與迫切危險。',
  },
  akathisia: {
    question: '內在非動不可的感覺，和開始或調整抗精神病藥的時間有何關係？活動時是否短暫緩解？',
    why: '藥物性靜坐不能與焦慮或疾病性躁動可重疊，判錯會影響對原藥的調整方向。',
  },
  mania: {
    question: '睡得少時仍有精神嗎？變化何時開始、是否影響判斷，與藥物或物質暴露誰先誰後？',
    why: '可區分失眠、躁性活化與藥物或物質效應，功能損害和危險行為影響照護層級。',
  },
  grief: {
    question: '悲傷如何隨回憶和情境起伏？一整天的興趣、自我評價、功能與安全有何改變？',
    why: '喪親和憂鬱發作可以並存，需以病程、持續性與失能程度決定支持或治療的強度。',
  },
  withdrawal: {
    question: '最後一次飲酒到症狀出現隔了多久，以前是否有戒斷抽搐或譫妄？',
    why: '近期減停、既往複雜性戒斷及當下生命徵象會影響急診或住院監測需求。',
  },
  psychosis: {
    question: '當事人如何理解這項經驗？何時開始，是否影響安全、功能，與物質或情緒發作有何關係？',
    why: '把主觀經驗與可核對的事實分開，才能判斷初發精神病、情緒發作或其他病因。',
  },
  sleepDifficulty: {
    question: '有機會睡時實際睡了幾小時、醒來仍想睡嗎？近來咖啡因、刺激物、酒精或其他物質的用量和時點有何改變？',
    why: '睡眠機會不足、難以入睡與睡眠需求下降的意義不同；日間疲倦和物質暴露有助解釋病程。',
  },
  documentedThreat: {
    question: '哪些威脅已有獨立紀錄？當事人此刻是否安全，對方還能接近嗎，誰能協助採取保護措施？',
    why: '題幹描述了可核對的外在事件。應先確認當下安全與支持，並分別評估仍未獲證實的細節與主觀困擾。',
  },
  threat: {
    question: '本人實際見聞了什麼、對這個解釋有多確信？哪些獨立資料可核對？這如何影響行為、困擾與當下安全？',
    why: '需同時照顧現實安全和主觀困擾，先核對來源與時間，再判斷是否需要身體或精神狀態檢查。',
  },
  depression: {
    question: '低落或快感缺失在一天中持續多久，已如何影響功能？過去有無情緒高昂且睡眠需求下降的時期？',
    why: '病程、失能程度和曾否躁性活化，會影響憂鬱的鑑別與治療選擇。',
  },
  anxiety: {
    question: '擔心是持續多時，還是在特定時刻突然達高峰？迴避或身體症狀如何影響生活？',
    why: '發作形式及身體病因影響檢查，以及選擇恐慌或廣泛性焦慮的治療方向。',
  },
  unknown: {
    question: '這次最明顯的改變是什麼、從何時開始，現在有任何立即的身體或安全問題嗎？',
    why: '先界定主訴、病程和處置時效，才能選擇有意義的鑑別問題。',
  },
};
const treatmentCards = {
  medical: {action: '啟動急性醫療照護，按呼吸道、呼吸、循環及意識檢查生命威脅；現場團隊依發現處理並完成交接。', when: '當下若有生理不穩、意識異常或近期可能中毒，立即評估。', monitor: '持續重評生命徵象與意識，交接發生時間、可能暴露、已行處置與反應。', source: 'emergency'},
  selfharm: {action: '直接評估意圖、近期行為及可動員的支持；與當事人共同約定安全計畫與交接方式。', when: '本次接觸即評估。迫切意圖、近期行為或身體傷害需立即啟動緊急照護。', monitor: '再次核對意圖變化、能否執行安全計畫，以及後續接手者。', source: 'selfharm'},
  delirium: {action: '即時檢查身體狀態、向照護者取得基線，回溯用藥與可能的感染、代謝或其他誘因。', when: '若為急性或波動改變，立即啟動醫療評估。', monitor: '重複觀察注意力、意識與生命徵象，追蹤處理誘因後的變化。', source: 'delirium'},
  perinatalEmergency: {action: '安排即時精神科與身體評估，請可信任照護者協助母嬰當下的照護。', when: '產後新發精神病性症狀、躁期線索或迅速失序時，立即安排面評。', monitor: '持續追蹤母嬰安全、清醒程度、現實檢驗、睡眠及照護支持。', source: 'perinatal'},
  intrusions: {action: '以開放問法釐清病識感、意圖、避免及反覆確認行為。若確認強迫症，討論有暴露與反應預防元素的 CBT。', when: '本次直接詢問母嬰安全。若出現意圖、命令或無法維持安全，立即升級照護。', monitor: '追蹤念頭造成的困擾、迴避、儀式行為與照顧功能，和本人商議可用支持。', source: 'perinatal'},
  akathisia: {action: '觀察坐姿和站姿、詢問內在躁動，核對新藥與加量時點；由處方團隊共同檢視原藥並討論替代選項。', when: '症狀出現在啟用或調高抗精神病藥後，應儘速檢視。', monitor: '採同一方式重評主觀困擾與外顯動作，可用 BARS。同期追蹤原有精神症狀及治療反應。', source: 'akathisia'},
  mania: {action: '安排精神科評估並核對促發藥物。成人確認躁期時，依既往反應、偏好、身體共病與生育考量討論抗躁治療。', when: '疑似躁期時加速評估；失去現實檢驗、嚴重衝動或無法自理時立即重評照護層級。', monitor: '向本人與家屬追蹤睡眠需求、活動、判斷及功能。若使用抗精神病藥，監測動作與代謝副作用。', source: 'bipolar'},
  psychosis: {action: '成人初發精神病宜及早轉介；確認診斷後共享決策，討論抗精神病藥、個別 CBT 及家庭介入。', when: '先核對身體病因、物質和安全。疑有初發精神病即加速專科評估。', monitor: '若用藥，追蹤症狀與功能，同步監測動作副作用、體重和代謝指標。', source: 'psychosis'},
  withdrawal: {action: '依最後飲酒時間、症狀及過往戒斷併發症安排醫療監測，穩定後銜接成癮照護。', when: '出現疑似戒斷時當日評估；抽搐、譫妄或生理不穩需立即處置。', monitor: '重複確認生命徵象、意識、震顫與神經學變化及治療反應。', source: 'alcohol'},
  grief: {action: '釐清失落經驗與希望得到的支持。若另符合憂鬱發作，依嚴重度與偏好討論心理或藥物治療。', when: '本次先估功能與安全，依病程和可用支持約定回診。', monitor: '追蹤日常功能、快感、無價值感及死亡想法是否持續或惡化。', source: 'depression'},
  depression: {action: '成人若符合單極憂鬱，依嚴重度及偏好討論行為活化、CBT 或藥物，先釐清雙相病史和交互作用。', when: '若已啟動憂鬱治療，通常於 2–4 週內覆核；自殺疑慮或用藥風險需更早聯繫。', monitor: '記錄症狀與工作生活功能、可接受度、副作用和安全狀態。', source: 'depression'},
  anxiety: {action: '成人若確立焦慮或恐慌疾患，依功能影響討論心理教育、CBT 等選項；評估身體或物質因素。', when: '先完成急性身體鑑別，再依功能與本人偏好約定治療及追蹤。', monitor: '追蹤擔憂或發作頻率、迴避、工作生活功能與治療反應。', source: 'anxiety'},
};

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
  const text = String(scenario);
  const {evidence, observations} = collect(text);
  const has = (...keys) => keys.some(key => evidence[key].present.length);
  const quotes = (keys, state = 'present') => [...new Set(keys.flatMap(key => evidence[key][state]))]
    .slice(0, 5).map(value => text.includes(value) ? '「' + value + '」' : value).join('、');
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
  const preparatoryCluster = has('farewell') && has('belongings');
  const acuteHarm = has('attempt', 'suicidePlan') || (has('suicide', 'selfHarm') && has('plan', 'unsafe', 'farewell'));
  if (acuteHarm) {
    flag('immediate', '自殺企圖、意圖或計畫線索', ['attempt', 'suicidePlan', 'suicide', 'plan','unsafe','farewell'],
      '立即當面核對近期行為、當下意圖與安全。若可能有立即危險，安排專人陪同、啟動緊急支援並交接急診。', 'selfharm');
  } else if (has('suicide', 'selfHarm')) {
    flag('urgent', '自殺或自傷相關陳述', ['suicide', 'selfHarm'], '本次接觸即直接詢問當下意圖、計畫、可近性、近期行為與支持者；若有迫切危險或身體傷害，立即啟動急診處置。', 'selfharm');
  }
  if (!acuteHarm && preparatoryCluster) {
    flag('urgent', '近期道別與分送重要物品', ['farewell', 'belongings'],
      '本次即核對行為背景、當下意圖、近期計畫與是否受傷。依直接評估決定陪同或急診交接。', 'selfharm');
  }
  if (has('dangerOthers', 'commands', 'infantIntent')) flag('immediate', '可能傷人或危險命令性內容', ['dangerOthers', 'commands', 'infantIntent'],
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
  const perinatalEmergency = has('postpartum') && (mania || has('psychosis', 'commands', 'confusion', 'infantIntent'));
  const perinatalIntrusions = has('postpartum') && has('intrusions');
  const akathisia = has('motorRestless') && has('antipsychoticChange');
  if (perinatalEmergency) {
    flag('immediate', '產後精神狀態或母嬰安全警訊', ['postpartum', 'maniaCore', 'psychosis', 'commands', 'confusion', 'infantIntent'],
      '立即安排母親的精神科與身體評估，同步確認嬰兒照護、現場支持和母嬰安全。', 'perinatal');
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
  if (perinatalEmergency && (mania || has('psychosis', 'commands'))) {
    differential.unshift({
      name: '產後精神病性發作待排', supporting: quotes(['postpartum', 'maniaCore', 'psychosis', 'commands']),
      against: '尚需釐清產前病史、與既往基線差異、物質或急性身體病因。',
      clarify: reviewPoints.postpartum.question,
    });
  }
  if (perinatalIntrusions) {
    differential.push({
      name: '產後侵入性意念或強迫相關症狀', supporting: quotes(['intrusions', 'infantHarm', 'postpartum']),
      against: '需直接區分不受歡迎的念頭、實際意圖、命令性經驗及現實檢驗。',
      clarify: reviewPoints.intrusions.question,
    });
    sources.add('perinatal');
    questions.push(reviewPoints.intrusions.question);
    workup.push('直接詢問念頭是否違背意願、有無準備、命令或迴避行為，並取得照護者旁證。');
    treatment.push(treatmentCards.intrusions.action);
  }
  if (akathisia) {
    differential.push({
      name: '抗精神病藥相關靜坐不能（akathisia）', supporting: quotes(['antipsychoticChange', 'motorRestless']),
      against: '焦慮、躁期或精神病性躁動也可能出現類似行為，需比較暴露前後病程。',
      clarify: reviewPoints.akathisia.question,
    });
    sources.add('akathisia');
    questions.push(reviewPoints.akathisia.question);
    workup.push('核對處方時間軸，以相同方法記錄主觀坐立難安及客觀動作。');
    treatment.push(treatmentCards.akathisia.action);
  }
  // A record of an unrelated event does not corroborate the reported threat.
  const corroboratedThreat = has('threatReport') && observations.some(o => {
    if (!['reported', 'collateral'].includes(o.status)) return false;
    const reference = /(?:跟蹤|監視|監控|威脅|騷擾|這(?:起|件)事|此事|\b(?:stalking|surveillance|watching|recording|monitoring|follow(?:ed|ing)|harassment|the threats?|the account|this (?:report|with footage)|threatening messages?)\b)/iu;
    return lastIndex(o.quote, cues.corroboration) >= 0 && reference.test(o.quote);
  });
  if (has('threatReport')) {
    questions.unshift(corroboratedThreat ? reviewPoints.documentedThreat.question : reviewPoints.threat.question);
    workup.push('分別記錄當事人的陳述、旁證和可核對的外在事實；評估當下安全、困擾、功能和其他精神狀態變化。');
    if (corroboratedThreat) {
      workup.push('核對與當事人所述威脅直接相關的紀錄、時間及來源；確認是否仍有危險、可取得的支持與保護方式。');
    } else {
      differential.push({
        name: '外在威脅的陳述：情境與現實檢驗待釐清', supporting: quotes(['threatReport']),
        against: '單一陳述不能確定外在事件或精神病性症狀。若有可核對的危險需優先處理。',
        clarify: reviewPoints.threat.question,
      });
    }
  }
  if (has('grief')) {
    differential.push({
      name: '喪親後的哀傷反應', supporting: quotes(['grief', 'depression']),
      against: '若低落或快感缺失廣泛而持續並有功能受損，需另評估共存的憂鬱發作。',
      clarify: reviewPoints.grief.question,
    });
    questions.push(reviewPoints.grief.question);
    sources.add('depression');
    treatment.push(treatmentCards.grief.action);
  }
  if (has('depression')) pathway('depression', ['depression']);
  if (has('anxiety')) pathway('anxiety', ['anxiety']);

  const sleepWithFatigue = has('sleep', 'sleepDifficulty') && has('fatigue');
  if (sleepWithFatigue && !mania) {
    questions.unshift(reviewPoints.sleepDifficulty.question);
    workup.push('重建實際睡眠時段與可用睡眠機會，核對日間功能及咖啡因、刺激物、酒精和用藥時序。');
  }
  const historicalHarm = quotes(['suicide', 'suicidePlan', 'selfHarm', 'attempt', 'overdose', 'dangerOthers'], 'history');
  if (historicalHarm) questions.unshift('情境提到既往的' + historicalHarm + '。請核對發生時間、後續處置、近期變化與目前意圖。');
  questions.push('直接詢問當下自傷、傷人、受傷害的可能，以及可聯繫的支持者。', '核對尚未掌握的既往發作、平時功能、用藥與物質使用。必要時向家屬或照護團隊取得旁證。');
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
  const anyHarm = has('suicide', 'selfHarm') || acuteHarm || preparatoryCluster;
  const priorities = [
    [has('unstable', 'rigidity', 'catatonia') && urgency === 'immediate', 'medical'],
    [has('overdose'), 'poisoning'], [acuteHarm, 'immediateHarm'], [perinatalEmergency, 'postpartum'],
    [has('dangerOthers', 'commands', 'infantIntent'), 'otherSafety'], [has('confusion', 'severeWithdrawal'), 'delirium'],
    [anyHarm, 'harm'], [alcohol, 'withdrawal'], [perinatalIntrusions, 'intrusions'], [akathisia, 'akathisia'],
    [mania, 'mania'], [has('psychosis'), 'psychosis'], [corroboratedThreat, 'documentedThreat'], [has('threatReport'), 'threat'], [has('grief'), 'grief'],
    [has('depression'), 'depression'], [sleepWithFatigue, 'sleepDifficulty'], [has('anxiety'), 'anxiety'],
  ];
  const primary = priorities.find(([applies]) => applies)?.[1] || 'unknown';
  let nextQuestion = reviewPoints[primary];
  if (acuteHarm && evidence.suicide.negative.length && observations.some(o => o.status === 'collateral')) {
    nextQuestion = {
      question: '本人與旁證對最近的準備或行為如何描述？誰親眼所見、何時發生，現在能否在場陪同？',
      why: '當下的否認與近期旁證需要同時保留；核對時間與行為會改變陪同及緊急交接安排。',
    };
  }
  // Prioritize emergency care even when competing diagnoses are listed below it.
  const careKeys = [
    [['poisoning', 'medical'].includes(primary), 'medical'], [anyHarm, 'selfharm'], [perinatalEmergency, 'perinatalEmergency'], [has('confusion', 'severeWithdrawal'), 'delirium'],
    [alcohol, 'withdrawal'], [perinatalIntrusions && !perinatalEmergency, 'intrusions'], [akathisia, 'akathisia'],
    [mania, 'mania'], [has('psychosis', 'commands'), 'psychosis'], [has('grief'), 'grief'],
    [has('depression') && !has('grief'), 'depression'], [has('anxiety'), 'anxiety'],
  ];
  const carePlan = careKeys.filter(([applies]) => applies).map(([, key]) => {
    const card = treatmentCards[key];
    const stableOnly = ['mania','psychosis','akathisia','grief','anxiety','depression'].includes(key);
    return urgency === 'immediate' && stableOnly ? {...card, when: '先完成當下緊急處置與交接。' + card.when} : {...card};
  });
  for (const card of carePlan) sources.add(card.source);
  const reasoning = {
    observations: observations.slice(0, 12), nextQuestion,
    alternatives: differential.map(item => ({hypothesis: item.name, discriminator: item.clarify})),
    carePlan,
  };
  const names = differential.map(item => item.name);
  const observed = observations.find(o => o.status === 'collateral' || o.status === 'reported');
  const introduction = observed ? '情境記載「' + observed.quote + '」。' : '';
  const impression = names.length ? introduction + '目前可考慮' + names.slice(0, 3).join('、') + '。'
    : redFlags.length ? '本次優先處理' + redFlags[0].name + '；原文仍不足以確定精神科診斷。'
    : '目前描述不足以形成明確診斷假設。請補主訴、時間軸、功能及可取得的旁證。';
  return {
    summary: impression,
    urgency,
    urgencyReason: urgency === 'undetermined' ? '僅憑目前文字無法決定處置時效；未觸發規則仍須直接評估急症與安全。'
      : '情境包含「' + flags[0].name + '」相關文字，需核對陳述者與時間，並依現場評估決定照護。',
    reasoning, redFlags, differential, questions, workup,
    management: {immediate, treatment, followUp}, sources: [...sources],
  };
}
