// Run with: node --test tests/floating-coverage.test.cjs
// Uses the project's TypeScript compiler; no additional test dependencies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const cache = new Map();

function loadSource(relative) {
  const filename = path.resolve(root, relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const localRequire = (request) => {
    if (!request.startsWith('.') && !request.startsWith('@/')) return require(request);
    const candidate = request.startsWith('@/') ? path.join(root, request.slice(2))
      : path.resolve(path.dirname(filename), request);
    const target = [candidate, `${candidate}.ts`].find((file) => fs.existsSync(file) && fs.statSync(file).isFile());
    if (!target) throw new Error(`Cannot resolve ${request} from ${filename}`);
    return loadSource(target);
  };
  vm.runInThisContext(`(function(require, module, exports) { ${output}\n})`, { filename })(
    localRequire, module, module.exports,
  );
  return module.exports;
}

const coverage = loadSource('lib/floatingCoverage.ts');
const display = loadSource('components/dashboard/floatingDisplayLogic.ts');
const participants = new Map([
  ['13', { id: '13', name: 'Paul' }],
  ['9', { id: '9', name: 'Jessica' }],
  ['12', { id: '12', name: 'Naveed' }],
  ['20', { id: '20', name: 'Tiffany' }],
  ['19', { id: '19', name: 'Sumera' }],
  ['7', { id: '7', name: 'Jacob' }],
  ['17', { id: '17', name: 'Scott' }],
  ['21', { id: '21', name: 'Zara' }],
  ['22', { id: '22', name: 'Zoya' }],
]);
const groups = coverage.buildFloatingParticipantGroups(participants);
const slot = { id: 's1', startTime: '10:30', endTime: '11:00', displayTime: '10:30am - 11:00am' };
const staff = [
  { id: 'a', name: 'Anita', gender: 'female' },
  { id: 'b', name: 'Bruno', gender: 'male' },
  { id: 'c', name: 'Chelsea', gender: 'female' },
  { id: 'd', name: 'Dalida', gender: 'female' },
  { id: '20', name: 'Mikaela', gender: 'female' },
];
const staffById = new Map(staff.map((person) => [person.id, person]));
const outing = {
  id: 'outing-1', startTime: '10:00', endTime: '12:00', staffIds: ['d'],
  participantIds: ['13', '9', '12', '19', '7'],
};
const attending = new Set(groups.frontRoom);
const presence = (ids = attending, outings = [outing], target = slot) =>
  coverage.getFloatingRoomPresence(groups.frontRoom, ids, target, outings);
const cell = (row, outings = [outing], attendingIds = [...attending], room = 'frontRoom', target = slot) =>
  display.resolveFloatingCellState({
    room, row, slot: target, staffById,
    context: display.buildFloatingDisplayContext({
      participantsById: participants, attendingParticipants: attendingIds, activeOutings: outings,
    }),
  });
const options = (assignments, extra = {}) => ({
  assignments, timeSlots: [slot], staff, participantGroups: groups,
  attending: new Set([...attending, '17', '21', '22']), outings: [outing], ...extra,
});

test('one Front Room participant remaining needs cover and a split cell', () => {
  const state = presence();
  assert.deepEqual(state.onsiteIds, ['20']);
  assert.equal(state.offsiteIds.length, 5);
  assert.equal(state.requiresCoverage, true);
  assert.equal(state.allOffsite, false);
  const resolved = cell({ frontRoom: 'a' });
  assert.equal(resolved.label, 'Anita');
  assert.equal(resolved.variant, 'normal');
  assert.equal(resolved.detail, 'Staying: Tiffany');
  assert.match(resolved.offsiteLabel, /Paul/);
  assert.doesNotMatch(resolved.offsiteLabel, /Tiffany/);
});

test('two participants remaining still need a floater', () => {
  const state = presence(attending, [{ ...outing, participantIds: ['13', '9', '12', '7'] }]);
  assert.deepEqual(state.onsiteIds, ['20', '19']);
  assert.equal(state.requiresCoverage, true);
});

test('only all attending room participants offsite closes a room', () => {
  const resolved = cell({ frontRoom: 'a' }, [outing], ['13', '9']);
  assert.equal(resolved.variant, 'offsite');
  assert.equal(resolved.staffId, null);
  assert.equal(resolved.offsiteLabel, null);
  assert.equal(resolved.needsCover, false);
});

test('a room with no attending participants needs no coverage', () => {
  assert.equal(presence(new Set()).requiresCoverage, false);
  assert.equal(cell({ frontRoom: 'a' }, [outing], []).variant, 'notAttending');
  assert.equal(coverage.findFrontRoomCoverageGaps(options({}, { attending: new Set() })).length, 0);
});

test('unassigned Front Room during an unrelated outing is a gap, never offsite', () => {
  const resolved = cell({}, [{ ...outing, participantIds: ['17'] }]);
  assert.equal(resolved.label, 'Needs cover');
  assert.equal(resolved.variant, 'empty');
  assert.equal(resolved.needsCover, true);
  assert.equal(resolved.offsiteLabel, null);
});

test('an assigned staff member on outing leaves a visible cover gap', () => {
  const resolved = cell({ frontRoom: 'd' });
  assert.equal(resolved.label, 'Needs cover');
  assert.equal(resolved.variant, 'empty');
  assert.equal(resolved.staffId, null);
  assert.equal(coverage.findFrontRoomCoverageGaps(options({ s1: { frontRoom: 'd' } })).length, 1);
});

test('outing windows restore staff and participants at the exact return boundary', () => {
  const timed = [{ ...outing, startTime: '10:30', endTime: '11:00' }];
  const before = { startTime: '10:00', endTime: '10:30' };
  const after = { startTime: '11:00', endTime: '11:30' };
  assert.equal(presence(attending, timed, before).offsiteIds.length, 0);
  assert.equal(presence(attending, timed).offsiteIds.length, 5);
  assert.equal(presence(attending, timed, after).offsiteIds.length, 0);
  assert.equal(coverage.isFloatingStaffOffsite(before, 'd', timed), false);
  assert.equal(coverage.isFloatingStaffOffsite(slot, 'd', timed), true);
  assert.equal(coverage.isFloatingStaffOffsite(after, 'd', timed), false);
  assert.equal(cell({ frontRoom: 'd' }, timed, [...attending], 'frontRoom', after).label, 'Dalida');
});

test('a partial-slot outing conservatively reserves the whole overlapping slot', () => {
  const timed = [{ ...outing, startTime: '10:45', endTime: '11:15' }];
  assert.equal(coverage.isFloatingStaffOffsite(slot, 'd', timed), true);
  assert.deepEqual(presence(attending, timed).onsiteIds, ['20']);
});

test('missing or invalid outing times retain the existing all-day rule', () => {
  for (const times of [{ startTime: '', endTime: '' }, { startTime: '11:00', endTime: '' },
    { startTime: '12:00', endTime: '10:00' }]) {
    assert.equal(coverage.isFloatingStaffOffsite(slot, 'd', [{ ...outing, ...times }]), true);
  }
});

test('two outings and linked additional vehicles combine their actual participants', () => {
  const outings = [
    { ...outing, participantIds: ['13'] },
    { id: 'outing-2', startTime: '11:00', endTime: '12:00', participantIds: ['20'], staffIds: [] },
    { id: 'outing-3', linkedOutingId: 'outing-1', participantIds: ['9'], staffIds: ['b'] },
  ];
  assert.deepEqual(presence(attending, outings).offsiteIds, ['13', '9']);
  assert.equal(coverage.isFloatingStaffOffsite(slot, 'b', outings), true);
  assert.equal(coverage.isFloatingStaffOffsite({ startTime: '12:00', endTime: '12:30' }, 'b', outings), false);
});

test('name grouping supports current UUIDs and numeric legacy IDs', () => {
  const people = new Map([['uuid-paul', { id: 'uuid-paul', legacy_id: 13, name: ' Paul ' }]]);
  const group = coverage.buildFloatingParticipantGroups(people).frontRoom;
  assert.ok(group.includes('13'));
  assert.ok(group.includes('uuid-paul'));
  assert.equal(coverage.floatingParticipantName('13', people), ' Paul ');
  assert.equal(coverage.getFloatingRoomPresence(group, new Set(['uuid-paul']), slot, []).requiresCoverage, true);
});

test('legacy offsite markers cannot hide an onsite Front Room participant', () => {
  assert.equal(cell({ frontRoom: '__OFFSITE__' }).label, 'Needs cover');
  assert.equal(cell({ frontRoom: 'unknown-staff' }).needsCover, true);
  assert.equal(cell({ frontRoom: '20' }).needsCover, true);
});

test('gap filling preserves other rooms and valid Front Room choices', () => {
  const second = { ...slot, id: 's2', startTime: '11:00', endTime: '11:30' };
  const original = { s1: { scotty: 'a', twins: 'b' }, s2: { frontRoom: 'a', scotty: 'b', twins: 'c' } };
  const result = coverage.fillFrontRoomCoverageGaps(options(original, { timeSlots: [slot, second] }));
  assert.equal(result.filled, 1);
  assert.equal(result.unfilled, 0);
  assert.deepEqual(result.assignments.s1, { frontRoom: 'c', scotty: 'a', twins: 'b' });
  assert.strictEqual(result.assignments.s2, original.s2);
  assert.deepEqual(original.s1, { scotty: 'a', twins: 'b' });
  assert.equal(coverage.findFrontRoomCoverageGaps(options(result.assignments, { timeSlots: [slot, second] })).length, 0);
});

test('gap filling reports unavailable cover without double-booking or using restricted staff', () => {
  const original = { s1: { scotty: 'a', twins: 'b' } };
  const result = coverage.fillFrontRoomCoverageGaps(options(original, { staff: staff.filter((p) => p.id !== 'c') }));
  assert.equal(result.filled, 0);
  assert.equal(result.unfilled, 1);
  assert.strictEqual(result.assignments, original);
});

test('inactive room assignments do not prevent using the available staff member', () => {
  const result = coverage.fillFrontRoomCoverageGaps(options(
    { s1: { twins: 'a' } }, { attending: new Set(['20']), staff: [staff[0]] },
  ));
  assert.equal(result.assignments.s1.frontRoom, 'a');
});

test('duplicate Front Room supervision is a gap and repair uses a different staff member', () => {
  const original = { s1: { frontRoom: 'a', scotty: 'a', twins: 'b' } };
  assert.equal(coverage.findFrontRoomCoverageGaps(options(original)).length, 1);
  assert.equal(coverage.fillFrontRoomCoverageGaps(options(original)).assignments.s1.frontRoom, 'c');
});

test('fill respects slot-specific restrictions without changing a valid manual choice', () => {
  const original = { s1: { frontRoom: 'a' } };
  assert.strictEqual(coverage.fillFrontRoomCoverageGaps(options(original), () => false).assignments, original);
  assert.equal(coverage.fillFrontRoomCoverageGaps(options({}), () => false).unfilled, 1);
});

test('Twins FSO display stays intact for covered, offsite and absent participants', () => {
  const fso = { startTime: '11:00', endTime: '11:30' };
  assert.equal(cell({ twins: 'a' }, [], ['21', '22'], 'twins', fso).showFso, true);
  assert.equal(cell({ twins: 'd' }, [outing], ['21', '22'], 'twins', fso).label, 'Needs cover');
  assert.equal(cell({ twins: 'a' }, [], [], 'twins', fso).showFso, false);
});

test('legacy outing fallback and empty vehicles do not create false offsite cells', () => {
  assert.equal(coverage.getFloatingOutings([], outing).length, 1);
  assert.equal(coverage.getFloatingOutings([{ id: 'outing-4', staffIds: [], participantIds: [] }]).length, 0);
  assert.equal(cell({}, [{ id: 'outing-4', staffIds: [], participantIds: [] }]).needsCover, true);
});

test('display flags staff removed from the Dream Team as needing cover', () => {
  const resolved = display.resolveFloatingCellState({
    room: 'frontRoom', slot, row: { frontRoom: 'a' }, staffById,
    context: display.buildFloatingDisplayContext({
      participantsById: participants, attendingParticipants: ['20'], activeOutings: [], workingStaff: ['b'],
    }),
  });
  assert.equal(resolved.label, 'Needs cover');
  assert.equal(resolved.staffId, null);
});

test('display flags a Front Room staff member also covering an active other room', () => {
  const resolved = cell({ frontRoom: 'a', scotty: 'a' }, [outing], [...attending, '17']);
  assert.equal(resolved.needsCover, true);
  assert.equal(resolved.detail, 'Staying: Tiffany');
});

test('a trainee cannot count as the participant’s sole Front Room supervisor', () => {
  const resolved = display.resolveFloatingCellState({
    room: 'frontRoom', slot, row: { frontRoom: 'a' }, staffById,
    context: display.buildFloatingDisplayContext({
      participantsById: participants, attendingParticipants: ['20'], workingStaff: ['a', 'b'],
      trainingStaffToday: ['a'],
    }),
  });
  assert.equal(resolved.needsCover, true);
  assert.equal(resolved.staffId, null);
});

test('William staying behind after the other Front Room participants leave requires cover', () => {
  const williamId = 'participant-william';
  const people = new Map([...participants, [williamId, { id: williamId, name: 'William' }]]);
  const participantGroups = coverage.buildFloatingParticipantGroups(people);
  const allAttending = new Set([...groups.frontRoom, williamId]);
  const outings = [{ ...outing, participantIds: groups.frontRoom }];
  const presence = coverage.getFloatingRoomPresence(participantGroups.frontRoom, allAttending, slot, outings);
  assert.deepEqual(presence.onsiteIds, [williamId]);
  assert.equal(presence.requiresCoverage, true);
  assert.equal(presence.allOffsite, false);

  const context = display.buildFloatingDisplayContext({
    participantsById: people, attendingParticipants: [...allAttending], activeOutings: outings,
  });
  const missing = display.resolveFloatingCellState({
    room: 'frontRoom', slot, row: { frontRoom: '__OFFSITE__' }, staffById, context,
  });
  assert.equal(missing.label, 'Needs cover');
  assert.equal(missing.detail, 'Staying: William');
  assert.match(missing.offsiteLabel, /Tiffany/);

  const input = options({ s1: { frontRoom: '__OFFSITE__' } }, {
    participantGroups, attending: allAttending, outings,
  });
  assert.equal(coverage.findFrontRoomCoverageGaps(input).length, 1);
  const filled = coverage.fillFrontRoomCoverageGaps(input);
  assert.equal(filled.filled, 1);
  assert.equal(filled.unfilled, 0);
  assert.equal(coverage.findFrontRoomCoverageGaps({ ...input, assignments: filled.assignments }).length, 0);
});

test('William is counted individually when out, when everyone is out, and when absent', () => {
  const williamId = 'participant-william';
  const people = new Map([...participants, [williamId, { id: williamId, name: 'William' }]]);
  const roomIds = coverage.buildFloatingParticipantGroups(people).frontRoom;
  const allAttending = new Set([...groups.frontRoom, williamId]);
  const williamOut = coverage.getFloatingRoomPresence(roomIds, allAttending, slot, [
    { ...outing, participantIds: [williamId] },
  ]);
  assert.deepEqual(williamOut.offsiteIds, [williamId]);
  assert.equal(williamOut.onsiteIds.length, 6);
  assert.equal(williamOut.requiresCoverage, true);

  const allOut = coverage.getFloatingRoomPresence(roomIds, allAttending, slot, [
    { ...outing, participantIds: [...allAttending] },
  ]);
  assert.equal(allOut.allOffsite, true);
  assert.equal(allOut.requiresCoverage, false);
  const absent = coverage.getFloatingRoomPresence(roomIds, new Set(groups.frontRoom), slot, [
    { ...outing, participantIds: groups.frontRoom },
  ]);
  assert.equal(absent.allOffsite, true);
  assert.equal(absent.onsiteIds.length, 0);
});
