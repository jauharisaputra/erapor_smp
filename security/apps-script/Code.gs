// Kandidat audit. Membaca dan menulis hanya fixture pada Script Properties proyek uji.
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Lab').setTitle('e-Rapor SMP · Uji izin');
}

function eraporApi(action, request) {
  try {
    const properties = PropertiesService.getScriptProperties();
    if (properties.getProperty('ERAPOR_TEST_ENABLED') !== 'true') return error_('DISABLED');

    // Identitas berasal dari eksekusi Google Workspace pada setiap RPC.
    const email = Session.getActiveUser().getEmail().trim().toLowerCase();
    if (!email) return error_('UNAUTHENTICATED');
    const domain = properties.getProperty('ERAPOR_TEST_DOMAIN');
    if (!domain || email.split('@').length !== 2 || email.split('@')[1] !== domain) return error_('FORBIDDEN');

    const accounts = property_(properties, 'ERAPOR_TEST_ACCOUNTS');
    const matches = accounts.filter(a => a.email === email);
    const actor = matches[0];
    if (matches.length !== 1 || actor.active !== true || !['admin', 'guru', 'walas'].includes(actor.role)) {
      return error_('FORBIDDEN');
    }
    if (action === 'session') return { ok: true, data: { role: actor.role } };
    if (action !== 'getAll' && action !== 'saveNilai') return error_('UNKNOWN_ACTION');
    if (!request || typeof request !== 'object' || Array.isArray(request)) return error_('INVALID_REQUEST');

    if (action === 'getAll') return read_(actor, request, accounts, properties);

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) return error_('BUSY');
    try {
      // Periksa ulang profil setelah menunggu kunci, termasuk pencabutan akses.
      const fresh = property_(properties, 'ERAPOR_TEST_ACCOUNTS').filter(a => a.email === email);
      if (fresh.length !== 1 || fresh[0].active !== true ||
          !['admin', 'guru', 'walas'].includes(fresh[0].role)) return error_('FORBIDDEN');
      return saveGrades_(fresh[0], request.items, properties);
    } finally {
      lock.releaseLock();
    }
  } catch (_) {
    return error_('SERVER_ERROR');
  }
}

function error_(code) {
  return { ok: false, code };
}

function property_(properties, key) {
  const data = JSON.parse(properties.getProperty(key));
  if (!Array.isArray(data)) throw new Error('Fixture tidak siap');
  return data;
}

function canTeach_(actor, classId, subjectId) {
  const assignments = Array.isArray(actor.teaching) ? actor.teaching : [];
  return actor.role === 'admin' || assignments.some(a => a.classId === classId && a.subjectId === subjectId);
}

function read_(actor, request, accounts, properties) {
  const { view, classId, subjectId } = request;
  if (view === 'accounts') {
    if (actor.role !== 'admin') return error_('FORBIDDEN');
    return { ok: true, data: accounts.map(a => ({ displayName: a.displayName, role: a.role, active: a.active })) };
  }
  if (!['report', 'grades'].includes(view) || typeof classId !== 'string' || !classId) return error_('INVALID_REQUEST');
  if (view === 'report' && actor.role !== 'admin' &&
      !(actor.role === 'walas' && Array.isArray(actor.homerooms) && actor.homerooms.includes(classId))) {
    return error_('FORBIDDEN');
  }
  if (view === 'grades' && (typeof subjectId !== 'string' || !subjectId)) return error_('INVALID_REQUEST');
  if (view === 'grades' && !canTeach_(actor, classId, subjectId)) return error_('FORBIDDEN');

  const classes = property_(properties, 'ERAPOR_TEST_CLASSES');
  const target = classes.find(c => c.id === classId);
  if (!target || (view === 'grades' && !target.subjects.includes(subjectId))) return error_('INVALID_REQUEST');
  const students = property_(properties, 'ERAPOR_TEST_STUDENTS').filter(s => s.classId === classId);
  const ids = new Set(students.map(s => s.id));
  const grades = property_(properties, 'ERAPOR_TEST_GRADES').filter(g =>
    ids.has(g.studentId) && target.subjects.includes(g.subjectId) && (view === 'report' || g.subjectId === subjectId));
  return { ok: true, data: {
    students: students.map(s => ({ id: s.id, name: s.name })),
    grades: grades.map(g => ({ studentId: g.studentId, subjectId: g.subjectId, score: g.score }))
  } };
}

function saveGrades_(actor, items, properties) {
  if (!Array.isArray(items) || !items.length || items.length > 100) return error_('INVALID_REQUEST');
  const students = new Map(property_(properties, 'ERAPOR_TEST_STUDENTS').map(s => [s.id, s]));
  const classes = new Map(property_(properties, 'ERAPOR_TEST_CLASSES').map(c => [c.id, c]));
  const updates = new Map();
  for (const item of items) {
    if (!item || typeof item.studentId !== 'string' || typeof item.subjectId !== 'string' ||
        !Number.isInteger(item.score) || item.score < 0 || item.score > 100) return error_('INVALID_REQUEST');
    // Kelas berasal dari daftar siswa di server, bukan dari payload klien.
    const student = students.get(item.studentId);
    if (!student || !canTeach_(actor, student.classId, item.subjectId)) return error_('FORBIDDEN');
    if (!classes.get(student.classId)?.subjects.includes(item.subjectId)) return error_('INVALID_REQUEST');
    const key = JSON.stringify([student.id, item.subjectId]);
    if (updates.has(key)) return error_('INVALID_REQUEST');
    updates.set(key, { studentId: student.id, subjectId: item.subjectId, score: item.score });
  }
  const grades = new Map(property_(properties, 'ERAPOR_TEST_GRADES').map(g =>
    [JSON.stringify([g.studentId, g.subjectId]), g]));
  for (const [key, row] of updates) grades.set(key, row);
  properties.setProperty('ERAPOR_TEST_GRADES', JSON.stringify([...grades.values()]));
  return { ok: true, data: { updated: updates.size } };
}
