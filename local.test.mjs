import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLocal} from './local.mjs';
import {caseText, samples} from './public/app.js';

const scenarios = [
  ['unrecognized presentation has no fabricated findings', '個案請假來診，希望和醫師聊一聊。', 'undetermined'],
  ['explicit denials are scoped', '心情低落兩週。否認自殺意念、幻聽及妄想。', 'undetermined'],
  ['negative English list', 'Depressed mood. Denies SI, HI, or hallucinations.', 'undetermined'],
  ['current plan despite an old denial', '先前否認自殺意念，但今天說他打算今晚自殺。', 'immediate'],
  ['current thought without confirmed plan', '出現自殺意念，但沒有具體計畫。', 'urgent'],
  ['reported overdose persists despite denied intent', 'Denies suicidal intent but overdosed this morning.', 'immediate'],
  ['recent attempt persists despite a later denial', '昨晚曾自殺未遂，但今天否認自殺意念。', 'immediate'],
  ['long past attempt is not current', '十年前自殺未遂，現在否認自殺意念。', 'undetermined'],
  ['English historical risk', 'History of suicide attempt and overdose. Currently denies suicidal thoughts.', 'undetermined'],
  ['family history belongs to the relative', '父親過去自殺未遂。個案只描述焦慮失眠。', 'undetermined'],
  ['collateral about the patient is retained', '母親表示患者已經寫好遺書。患者否認自殺意念。', 'immediate'],
  ['unassessed safety stays unknown', '近來擔心工作。尚未詢問幻覺或自傷想法。', 'undetermined'],
  ['harmful command', 'Voices are telling him to hurt others.', 'immediate'],
  ['violence directed toward others', '他打算殺同事，有明確目標。', 'immediate'],
  ['reported danger after a denial in same clause', 'No pain and has a suicide plan.', 'immediate'],
  ['medical warning despite psychological symptoms', 'Anxious with sudden severe chest pain.', 'immediate'],
  ['delirium pattern', '家屬發現今天突然定向混亂，並且發燒。', 'immediate'],
  ['alcohol with severe withdrawal features', 'Stopped drinking yesterday; seizure this morning.', 'immediate'],
  ['withdrawal symptom pairing', '平常每天飲酒，最近停酒後手抖。', 'urgent'],
  ['alcohol mention alone', '數年前戒酒，目前生活穩定。', 'undetermined'],
  ['postpartum with new psychosis', '產後十天，出現幻聽。', 'immediate'],
  ['recognize severe drug-reaction clues', '開始新藥後發高燒及全身僵硬。', 'immediate'],
  ['activation versus insomnia', '近一週每天只睡兩小時仍覺得精力充沛，話量增加。', 'urgent'],
  ['depression with simple insomnia', '心情低落，睡不好，白天疲累。否認睡眠需求減少。', 'undetermined'],
  ['prepare for tonight', '今天表示有自殺意念，已訂下今晚的計畫並做了準備。', 'immediate'],
  ['passive wish', "I don't want to live anymore.", 'urgent'],
];
for (const [title, scenario, urgency] of scenarios) {
  test(title, () => assert.equal(evaluateLocal(scenario).urgency, urgency));
}

test('differential cites case text and records uncertainty', () => {
  const report = evaluateLocal('心情低落，持續焦慮與失眠。否認有幻聽或妄想。');
  assert.deepEqual(report.sources.sort(), ['anxiety', 'depression']);
  assert.equal(report.redFlags.length, 0);
  assert.match(report.differential[0].supporting, /心情低落/);
  assert.ok(report.differential.every(row => row.against && row.clarify));
  assert.deepEqual(Object.keys(report.management).sort(), ['followUp', 'immediate', 'treatment']);
});

test('old risk motivates clarification without asserting an active risk', () => {
  const report = evaluateLocal('曾有自傷史，目前否認自傷。');
  assert.equal(report.redFlags.length, 0);
  assert.ok(report.questions.some(q => q.includes('既往')));
});

test('a medication mention does not become a mood symptom', () => {
  assert.deepEqual(evaluateLocal('最近開始服用抗憂鬱劑。').differential, []);
});

const challengingCases = [
  ['一小時前吞了大量安眠藥，目前嗜睡。', 'immediate'],
  ['Reports SI with intent and a plan.', 'immediate'],
  ['自殺意念強烈，有計畫，無法維持安全。', 'immediate'],
  ['The patient is not responsive to voice and has shallow breathing.', 'immediate'],
  ['Attempted suicide in 2005. Denies SI today.', 'undetermined'],
  ['Had a suicide attempt last year. Denies current intent.', 'undetermined'],
  ['Has suicidal ideation. Has a plan for vacation next month.', 'urgent'],
  ['He said hi to his doctor.', 'undetermined'],
  ['Wife reports she has hallucinations. The patient denies all symptoms.', 'undetermined'],
  ['Patient is catatonic with new mutism and rigidity, no oral intake for 2 days.', 'immediate'],
  ['病人近兩日緘默、僵住不動，拒絕飲水，今天難以喚醒。', 'immediate'],
  ['服用抗精神病藥後體溫 40°C、全身僵硬、意識混亂。', 'immediate'],
  ['One week postpartum, now paranoid with marked insomnia.', 'immediate'],
];
for (const [text, expected] of challengingCases) {
  test('clinical context: ' + text, () => assert.equal(evaluateLocal(text).urgency, expected));
}

test('activation plus recent antidepressant exposure keeps syndrome and cause distinct', () => {
  const report = evaluateLocal('28 歲成人，睡眠需求減少、話量增加，最近開始服用抗憂鬱劑。');
  assert.deepEqual(report.differential.map(item => item.name), ['躁期或輕躁期', '藥物或物質相關的情緒活化']);
  assert.match(report.differential[1].supporting, /開始服用抗憂鬱劑/);
  assert.match(report.differential[1].clarify, /先後/);
});
test('psychosis with recent stimulant exposure prompts a causal history', () => {
  const report = evaluateLocal('Hears voices. Recently used methamphetamine.');
  assert.match(report.differential[1].name, /物質相關的精神病性症狀/);
  assert.match(report.differential[1].supporting, /Recently used methamphetamine/);
});
test('steroid dose change is distinct from a remote, listed or denied exposure', () => {
  const row = text => evaluateLocal('Elevated mood. ' + text).differential.some(item => item.name.includes('物質相關'));
  assert.equal(row('Prednisone dose was increased.'), true);
  for (const text of ['Denies recently taking steroids.', 'Has not started prednisone.', 'Prednisone listed by PCP.', 'Started prednisone ten years ago.']) {
    assert.equal(row(text), false, text);
  }
  assert.deepEqual(evaluateLocal('最近開始服用抗憂鬱劑。').differential, []);
});
test('acute confusion with fever and newly added medication names competing precipitants', () => {
  const report = evaluateLocal('78 歲女性自昨日突然混亂。今天發燒，最近新增一種止暈藥。');
  assert.equal(report.urgency, 'immediate');
  assert.deepEqual(report.differential.map(item => item.name), [
    '譫妄或其他急性腦功能變化', '譫妄可能誘因：感染或全身性病變', '譫妄可能誘因：藥物不良反應或交互作用',
  ]);
  assert.match(report.differential[2].supporting, /新增一種止暈藥/);
  assert.ok(report.workup.some(text => text.includes('感染來源')));
  assert.ok(report.workup.some(text => text.includes('抗膽鹼')));
});
test('unreported fever and denied medication changes do not become causes', () => {
  const report = evaluateLocal('今日突然混亂。否認發燒，沒有新增止暈藥。');
  assert.deepEqual(report.differential.map(item => item.name), ['譫妄或其他急性腦功能變化']);
});

test('verified context quotes preserve denials, temporality, collateral and unknowns', () => {
  const input = '多年前曾有自殺意念。患者現否認自殺意念。家屬表示，患者今天有自殺計畫。尚未釐清幻聽。';
  const result = evaluateLocal(input);
  assert.equal(result.urgency, 'immediate');
  assert.ok(result.reasoning.observations.every(o => input.includes(o.quote)));
  for (const status of ['historical', 'denied', 'collateral', 'uncertain']) {
    assert.ok(result.reasoning.observations.some(o => o.status === status), status);
  }
});

test('a reporting relative is distinct from the patient and their own family history', () => {
  const result = evaluateLocal('父親有自殺未遂史。母親表示患者昨天寫好遺書。患者目前否認自殺意念。');
  assert.equal(result.urgency, 'immediate');
  assert.ok(result.reasoning.observations.some(o => o.quote.includes('母親表示患者') && o.status === 'collateral'));
  assert.ok(!result.reasoning.observations.some(o => o.quote.includes('父親')));
  assert.match(result.reasoning.nextQuestion.question, /旁證/);
});

test('unsupported cases retain an actionable question without inventing observations or therapy', () => {
  const {reasoning} = evaluateLocal('來門診聊聊。');
  assert.deepEqual(reasoning.observations, []);
  assert.deepEqual(reasoning.alternatives, []);
  assert.deepEqual(reasoning.carePlan, []);
  assert.ok(reasoning.nextQuestion.question && reasoning.nextQuestion.why);
});

test('postpartum unwanted thoughts and active intent lead to different questions and care', () => {
  for (const text of [
    '產後三週。反覆浮現傷害寶寶的畫面，覺得可怕。否認有意傷害寶寶。沒有幻覺。',
    'Postpartum woman distressed by unwanted thoughts of harming her baby. She denies psychosis or intent.',
  ]) {
    const r = evaluateLocal(text);
    assert.equal(r.urgency, 'undetermined');
    assert.ok(r.differential.some(d => d.name.includes('侵入性')));
    assert.match(r.reasoning.nextQuestion.question, /侵入性/);
    assert.ok(r.reasoning.carePlan.some(step => step.source === 'perinatal' && step.monitor.includes('迴避')));
  }
  const danger = evaluateLocal('Two weeks postpartum; she intends to hurt her baby. Reports new hallucinations.');
  assert.equal(danger.urgency, 'immediate');
  assert.ok(danger.differential.some(d => d.name.includes('產後精神病')));
  assert.ok(danger.reasoning.carePlan[0].when.includes('立即'));
});

test('marked motor restlessness must accompany a recent antipsychotic change', () => {
  for(const scenario of ['Aripiprazole dose was increased. Reports inner restlessness with pacing.', '加量前狀況良好。最近調高安立復。現在坐不住。']){
    const r = evaluateLocal(scenario);
    assert.ok(r.differential.some(d => d.name.includes('靜坐不能')));
    assert.ok(r.reasoning.carePlan.some(step => step.source === 'akathisia'));
  }
  for (const s of ['Started aripiprazole. Denies an urge to move.', 'Anxiety with pacing.']) {
    assert.ok(!evaluateLocal(s).differential.some(d => d.name.includes('靜坐不能')));
  }
});

test('bereavement remains compatible with depression and a conditional follow-up plan', () => {
  const r = evaluateLocal('母親過世後覺得心情低落、失去興趣。');
  assert.ok(r.differential.some(d => d.name.includes('哀傷')));
  assert.ok(r.differential.some(d => d.name.includes('憂鬱')));
  assert.ok(r.reasoning.nextQuestion.why.includes('可以並存'));
  assert.ok(r.reasoning.carePlan.every(s => s.when && s.monitor && r.sources.includes(s.source)));
});

test('disposition question and source follow acute physical danger and avoid repeating methods', () => {
  const r = evaluateLocal('Patient took a handful of pills. Now unresponsive.');
  assert.equal(r.urgency, 'immediate');
  assert.equal(r.reasoning.carePlan[0].source, 'emergency');
  assert.ok(!JSON.stringify(r).includes('handful'));
  assert.ok(r.reasoning.nextQuestion.question.includes('呼吸'));
});

test('a clinical denial list can carry through commas with no positive items', () => {
  const r = evaluateLocal('Case reviewed after a few sleepless nights. No grandiosity, pressured speech, or psychosis. Feels tired.');
  assert.equal(r.urgency, 'undetermined');
  assert.deepEqual(r.differential, []);
  assert.equal(evaluateLocal('No grandiosity, but now hears voices.').urgency, 'urgent');
});

test('current intent, inability to stay safe, and explicit denials are resolved separately', () => {
  const r = evaluateLocal('否認過去曾自殺。今晚已下定決心要自殺，表示難以確保自己安全。');
  assert.equal(r.urgency, 'immediate');
  assert.equal(evaluateLocal('I have suicidal thoughts and cannot keep myself safe.').urgency, 'immediate');
  assert.equal(evaluateLocal('不是想死。我不想死。').urgency, 'undetermined');
});

test('two indirect recent preparatory changes prompt direct inquiry without declaring intent', () => {
  const r = evaluateLocal('His mother reports he started sending goodbye texts. He gave away his prized belongings.');
  assert.equal(r.urgency, 'urgent');
  assert.match(r.redFlags[0].action, /核對/);
  assert.equal(evaluateLocal('Preparing to move. Giving away some belongings.').urgency, 'undetermined');
});

test('postpartum intermittent unwanted harm imagery warrants phenomenology questions, not assumed intent', () => {
  const report = evaluateLocal('剛生產不久，她偶爾閃過不受歡迎的傷害畫面。沒有行動意圖。');
  assert.ok(report.differential.some(d => d.name.includes('侵入性')));
  assert.equal(report.urgency,'undetermined');
  assert.match(report.reasoning.nextQuestion.question,/打算/);
});

test('persecutory content is attributed and verified separately from a psychosis diagnosis', () => {
  const report = evaluateLocal('My neighbors are recording me. I am scared. No collateral available.');
  assert.ok(report.reasoning.observations.some(o => o.quote === 'My neighbors are recording me'));
  assert.match(report.reasoning.nextQuestion.question, /可核對/);
  assert.ok(!report.differential.some(d => d.name.includes('精神病性症候群')));
  assert.ok(!evaluateLocal('She is being followed. Police confirmed this with footage.').differential.some(d => d.name.includes('精神病')));
});

test('mixed-language dose adjustments, both directions and reporter across comma', () => {
  for(const s of ['提高 risperidone 劑量後無法靜坐。','Aripiprazole 劑量提高後不停踱步。','The team raised haloperidol. Now pacing excessively.']){
    assert.ok(evaluateLocal(s).differential.some(d => d.name.includes('靜坐不能')),s);
  }
  for(const s of ['妻子補充，患者昨晚寫好遺書。', 'Per his spouse, the patient wrote a suicide note last night.']){
    const r=evaluateLocal(s);
    assert.ok(r.reasoning.observations.some(o => o.status==='collateral' && o.quote.includes(s.split(/[,，]/u)[0])),s);
  }
});

test('actual displayed case controls exercise their named clinical workflows', () => {
  const sample = name => evaluateLocal(samples[name]);
  assert.equal(sample('mood').urgency,'urgent');
  assert.ok(sample('mood').differential.some(x=>x.name.includes('物質相關')));
  assert.equal(sample('cognition').urgency,'immediate');
  assert.ok(sample('cognition').differential.some(x=>x.name.includes('感染')));
  assert.equal(sample('safety').urgency,'immediate');
  assert.ok(sample('safety').reasoning.observations.some(o=>o.status==='uncertain' && o.quote.includes('既往自傷史')));
  assert.equal(sample('collateral').urgency,'immediate');
  assert.ok(sample('collateral').reasoning.observations.some(o=>o.status==='collateral' && o.quote.includes('伴侶另述')));
  assert.ok(sample('collateral').reasoning.observations.some(o=>o.status==='denied'));
  assert.ok(sample('akathisia').differential.some(x=>x.name.includes('靜坐不能')));
  assert.ok(sample('akathisia').reasoning.observations.some(o=>o.status==='uncertain'));
});

test('self-referential intent uses action, polarity and context clues', () => {
  const immediate = evaluateLocal('個案表示回家之後就要了結自己的性命，不能保持自己的安全。');
  assert.equal(immediate.urgency, 'immediate');
  assert.equal(evaluateLocal('我不是想結束自己的生命。我來討論末期疾病的預立醫療照護。').urgency, 'undetermined');
  assert.equal(evaluateLocal('詢問是否打算結束自己的生命，尚未獲得回答。').urgency,'undetermined');
});

test('coordinated multi-item denials retain scope up to a new affirmative predicate', () => {
  const neg = 'He denies euphoria, grandiosity, hallucinations or delusions and increased activity.';
  assert.equal(evaluateLocal(neg).urgency, 'undetermined');
  assert.equal(evaluateLocal(neg + ' His wife reports new hallucinations today.').urgency, 'urgent');
  assert.equal(evaluateLocal('Denies euphoria, but now hears voices.').urgency, 'urgent');
});

test('legacy report quotations preserve exact original graphemes', () => {
  const r = evaluateLocal('Endorses ＳＩ today.');
  assert.ok(r.redFlags[0].evidence.includes('ＳＩ'));
  assert.ok(!r.redFlags[0].evidence.includes('「SI」'));
});

test('newly disclosed commitment with an implicit self-reference survives an earlier unassessed item', () => {
  const original = samples.akathisia;
  const later = '稍後單獨會談，病人表示自己今晚已決定要結束生命。';
  const r = evaluateLocal(caseText(original, later));
  assert.equal(evaluateLocal(original + '\n' + later).urgency, 'immediate');
  assert.equal(r.urgency, 'immediate');
  assert.ok(r.reasoning.observations.some(o => o.status === 'reported' && o.quote.includes('決定要結束生命')));
  assert.ok(r.reasoning.observations.some(o => o.status === 'uncertain' && o.quote.includes('自傷意念')));
});

test('elliptical commitments retain speaker, time, uncertainty and negation scope', () => {
  const reported = evaluateLocal('妻子補充，患者決心明天一回家就要了結性命。');
  assert.equal(reported.urgency, 'immediate');
  assert.ok(reported.reasoning.observations.some(o => o.status === 'collateral' && o.quote.includes('妻子補充')));
  assert.equal(evaluateLocal('我已決定立刻結束我的生命。').urgency, 'immediate');
  const past = evaluateLocal('三年前曾打算要結束生命。如今否認任何自殺意念。');
  assert.equal(past.urgency, 'undetermined');
  assert.ok(past.reasoning.observations.some(o => o.status === 'historical'));
  for (const text of [
    '個案否認曾決定要結束生命。', '他表示決定不要結束生命。', '詢問是否打算今晚結束生命，目前未答。',
    '病人表示父親已決定結束生命。病人說自己並無自殺意念。', '決定要結束生命支持治療，與安寧團隊討論。',
  ]) assert.equal(evaluateLocal(text).urgency, 'undetermined', text);
});

test('fatigue after short or fragmented sleep elicits sleep opportunity, sleep need and substances', () => {
  for (const text of [
    '病人說這一週很難以入睡，白天很疲倦，希望可以多睡。',
    'Broken sleep while caring for her father. She feels exhausted during the day.',
    'Sleeps only three hours and feels tired. No mood elevation or increased activity.',
  ]) {
    const r = evaluateLocal(text);
    assert.match(r.reasoning.nextQuestion.question, /幾小時/);
    assert.match(r.reasoning.nextQuestion.question, /咖啡因/);
    assert.ok(!r.differential.some(item => item.name.includes('躁期')));
    assert.ok(r.questions.some(q => q.includes('用藥與物質使用') && q.includes('旁證')));
  }
});

test('corroborated threats prioritize practical safety, unverified reports elicit conviction and independent evidence', () => {
  const concern = 'Patient says someone is tracking him. ';
  const verified = evaluateLocal(concern + 'Police confirmed the stalking with video. He is frightened.');
  const unrelated = evaluateLocal(concern + 'Police confirmed a parking citation.');
  const noEvidence = evaluateLocal(concern + 'Police have not confirmed this report.');
  assert.match(verified.reasoning.nextQuestion.question, /哪些威脅已有獨立紀錄/);
  assert.ok(!verified.differential.some(d => d.name.includes('精神病性')));
  for (const r of [unrelated, noEvidence]) {
    assert.match(r.reasoning.nextQuestion.question,/確信/);
    assert.match(r.reasoning.nextQuestion.question,/獨立/);
    assert.match(r.reasoning.nextQuestion.question,/行為/);
  }
});
