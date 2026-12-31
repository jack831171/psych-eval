import assert from 'node:assert/strict';
import test from 'node:test';
import { applyClinicianUrgency, caseText, newEncounter, observeTiming, priorWarnings, reportSections } from './public/app.js';

const flag = { name: '自傷警訊', evidence: '有準備行為', action: '立即安排面談' };
const immediate = { urgency: 'immediate', urgencyReason: '當下急迫', redFlags: [flag] };
const undetermined = { urgency: 'undetermined', urgencyReason: '需釐清', redFlags: [] };

test('follow-up is appended after the intact baseline and contains no prior model interpretation', () => {
  assert.equal(caseText(' 甲 '), '甲');
  assert.equal(caseText('甲', ' 乙 '), '甲\n\n【補充資料與旁證】\n乙');
  assert.equal(caseText('甲', ' '), '甲');
});

test('baseline and original urgent evidence survive a less urgent reassessment and the loading state', () => {
  const encounter = newEncounter();
  observeTiming(encounter, immediate, true);
  observeTiming(encounter, undetermined);
  for (const report of [undetermined, null]) {
    const preserved = priorWarnings(encounter, report);
    assert.equal(preserved.urgency, 'immediate');
    assert.deepEqual(preserved.flags, [flag]);
  }
  assert.equal(encounter.baseline, 'immediate');
  assert.equal(priorWarnings(encounter, immediate), null);
});

test('local emergency preview survives a lower model result even at the same urgency with different findings', () => {
  const encounter = newEncounter();
  observeTiming(encounter, immediate);
  observeTiming(encounter, undetermined, true);
  assert.equal(encounter.baseline, 'undetermined');
  assert.deepEqual(priorWarnings(encounter, undetermined).flags, [flag]);
  const changed = { ...immediate, redFlags: [{ name: '急性譫妄', evidence: '突然混亂', action: '急診' }] };
  observeTiming(encounter, changed);
  assert.deepEqual(priorWarnings(encounter, changed).flags, [flag]);
});

test('later increase remains linked to same encounter and a fresh case has no prior flags', () => {
  const encounter = newEncounter();
  observeTiming(encounter, undetermined, true);
  observeTiming(encounter, immediate);
  assert.equal(encounter.baseline, 'undetermined');
  assert.equal(priorWarnings(encounter, undetermined).urgency, 'immediate');
  const fresh = newEncounter();
  assert.equal(fresh.baseline, null);
  assert.equal(priorWarnings(fresh, null), null);
});

test('retains distinct diagnostic questions and removes repeated management only where already displayed', () => {
  const report = {
    differential: [{ name: '甲', clarify: '何時起病？' }],
    redFlags: [{ action: '立即陪同就醫。' }],
    questions: ['何時起病?', '能否進食？', '誰負責照顧？', '有何旁證？', '有何旁證?'],
    management: { immediate: ['立即陪同就醫', '監測生命徵象'], treatment: ['核實藥物紀錄。', '個別心理支持'],
      followUp: ['已確認交接？', '確認回診時間。'] },
  };
  const reasoning = { nextQuestion: { question: '能否進食？' }, alternatives: [
    { hypothesis: '甲', discriminator: '何時起病?' },
    { hypothesis: '甲', discriminator: '誰負責照顧？' },
    { hypothesis: '乙', discriminator: '何時起病？' },
  ], carePlan: [{ action: '核實藥物紀錄', when: '立即', monitor: '已確認交接？' }] };
  const sections = reportSections(report, reasoning);
  assert.deepEqual(sections.alternatives, reasoning.alternatives.slice(1));
  assert.deepEqual(sections.questions, ['有何旁證？']);
  assert.deepEqual(sections.immediate, ['監測生命徵象']);
  assert.deepEqual(sections.treatment, ['個別心理支持']);
  assert.deepEqual(sections.followUp, ['確認回診時間。']);
  assert.deepEqual(reportSections(report, null).treatment, ['核實藥物紀錄。', '個別心理支持']);
});

test('manual immediate disposition is attributed to clinical judgment and survives description updates or AI fallback', () => {
  const encounter = newEncounter();
  for (const mode of ['local', 'ai']) {
    const raw = { mode, report: undetermined };
    assert.equal(applyClinicianUrgency(raw, false), raw);
    const changed = applyClinicianUrgency(raw, true);
    assert.equal(changed.mode, mode);
    assert.equal(changed.report.urgency, 'immediate');
    assert.match(changed.report.redFlags[0].evidence, /臨床人員標記/);
    assert.match(changed.report.redFlags[0].action, /立即/);
    observeTiming(encounter, changed.report, true);
    assert.equal(encounter.baseline, 'immediate');
    assert.equal(priorWarnings(encounter, raw.report).flags[0].name, changed.report.redFlags[0].name);
    assert.equal(raw.report.urgency, 'undetermined');
  }
  const original = { mode: 'local', report: immediate, notice: '模型中斷' };
  const revised = applyClinicianUrgency(original, true);
  assert.equal(revised.notice, original.notice);
  assert.equal(revised.report.redFlags[1], flag);
  assert.match(revised.report.urgencyReason, /當下急迫/);
  assert.equal(newEncounter().peak, null);
});
