const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use(express.json({ limit: '15mb' }));

function createInitialStoreState() {
  return {
    courses: null,
    deletedCourseIds: [],
    students: [],
    deletedStudentKeys: [],
    registrations: [],
    deletedRegistrationIds: [],
    progress: {},
    adminProfile: null,
    siteSettings: {
      showAbhyasLogin: false,
      showStudentSucField: false
    },
    updatedAt: 0
  };
}

function loadStoreState() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...createInitialStoreState(),
          ...parsed,
          deletedCourseIds: Array.isArray(parsed.deletedCourseIds) ? parsed.deletedCourseIds : [],
          students: Array.isArray(parsed.students) ? parsed.students : [],
          deletedStudentKeys: Array.isArray(parsed.deletedStudentKeys) ? parsed.deletedStudentKeys : [],
          registrations: Array.isArray(parsed.registrations) ? parsed.registrations : [],
          deletedRegistrationIds: Array.isArray(parsed.deletedRegistrationIds) ? parsed.deletedRegistrationIds : [],
          progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
          siteSettings: {
            showAbhyasLogin: false,
            showStudentSucField: false,
            ...(parsed.siteSettings && typeof parsed.siteSettings === 'object' ? parsed.siteSettings : {})
          }
        };
      }
    }
  } catch (err) {
    console.warn('Could not read store.json, starting fresh:', err.message);
  }
  return createInitialStoreState();
}

let storeState = loadStoreState();
const sseClients = new Set();

function persistStoreState() {
  storeState.updatedAt = Date.now();
  try {
    const tmpFile = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(storeState), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist store.json:', err.message);
  }
}

function broadcastEvent(eventName, payload = {}) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify({ ...payload, updatedAt: storeState.updatedAt })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch (e) {
      sseClients.delete(res);
    }
  }
}

function uniquePush(arr, val) {
  if (!val) return;
  if (!arr.includes(val)) arr.push(val);
}

// SSE endpoint for real-time cross-device updates
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  res.write(`event: connected\ndata: ${JSON.stringify({ updatedAt: storeState.updatedAt })}\n\n`);
  sseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch (e) {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

// Full shared store snapshot
app.get('/api/store', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(storeState);
});

// Image upload endpoint (persists uploaded course thumbnails & admin photos for all devices)
app.post('/api/upload-image', (req, res) => {
  try {
    const { dataUrl, filename } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ error: 'Missing image data.' });
    }

    const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: 'Invalid image format. Please choose PNG, JPG, WebP, GIF, or SVG.' });
    }

    let ext = match[1].toLowerCase();
    if (ext === 'jpeg') ext = 'jpg';
    if (ext === 'svg+xml') ext = 'svg';
    if (!['png', 'jpg', 'webp', 'gif', 'svg'].includes(ext)) {
      return res.status(400).json({ error: 'Unsupported image type.' });
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      return res.status(413).json({ error: 'Image size must be under 10 MB.' });
    }

    const safeBase = String(filename || 'course-thumb')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 32) || 'image';
    const outName = `${safeBase}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, outName), buffer);

    return res.json({
      success: true,
      url: `/uploads/${outName}`
    });
  } catch (err) {
    console.error('Image upload error:', err);
    return res.status(500).json({ error: 'Failed to save image.' });
  }
});

// Save / Update single course
app.post('/api/courses', (req, res) => {
  const course = req.body && req.body.course ? req.body.course : req.body;
  if (!course || typeof course !== 'object' || !course.id) {
    return res.status(400).json({ error: 'Invalid course payload.' });
  }

  if (!Array.isArray(storeState.courses)) {
    storeState.courses = [];
  }

  storeState.deletedCourseIds = storeState.deletedCourseIds.filter(id => id !== course.id);
  const idx = storeState.courses.findIndex(c => c && c.id === course.id);
  const updatedCourse = { ...course, updatedAt: course.updatedAt || Date.now() };
  if (idx >= 0) {
    storeState.courses[idx] = { ...storeState.courses[idx], ...updatedCourse };
  } else {
    storeState.courses.unshift(updatedCourse);
  }

  persistStoreState();
  broadcastEvent('courses-updated', { courseId: course.id });
  return res.json({ success: true, course: updatedCourse });
});

// Initialize, merge, or authoritatively replace courses from client
app.put('/api/courses/sync', (req, res) => {
  const incoming = Array.isArray(req.body && req.body.courses) ? req.body.courses : [];
  const replaceAuthoritative = Boolean(req.body && req.body.replace === true);
  const deletedSet = new Set(storeState.deletedCourseIds);

  if (replaceAuthoritative) {
    storeState.courses = incoming.filter(c => c && typeof c === 'object' && c.id && !deletedSet.has(c.id));
  } else if (storeState.courses === null) {
    storeState.courses = incoming.filter(c => c && typeof c === 'object' && c.id && !deletedSet.has(c.id));
  } else {
    const mergedMap = new Map();
    storeState.courses.forEach(c => {
      if (c && c.id && !deletedSet.has(c.id)) mergedMap.set(c.id, c);
    });
    incoming.forEach(c => {
      if (!c || !c.id || deletedSet.has(c.id)) return;
      const existing = mergedMap.get(c.id);
      if (!existing || (c.updatedAt || 0) > (existing.updatedAt || 0)) {
        mergedMap.set(c.id, c);
      }
    });
    storeState.courses = Array.from(mergedMap.values());
  }

  persistStoreState();
  broadcastEvent('courses-updated');
  return res.json({ success: true, courses: storeState.courses });
});

// Delete single course
app.delete('/api/courses/:id', (req, res) => {
  const courseId = String(req.params.id || '').trim();
  if (!courseId) return res.status(400).json({ error: 'Missing course id.' });

  uniquePush(storeState.deletedCourseIds, courseId);
  if (Array.isArray(storeState.courses)) {
    storeState.courses = storeState.courses.filter(c => c && c.id !== courseId);
  } else {
    storeState.courses = [];
  }

  if (storeState.progress && storeState.progress[courseId]) {
    delete storeState.progress[courseId];
  }

  persistStoreState();
  broadcastEvent('courses-updated', { deletedCourseId: courseId });
  return res.json({ success: true });
});

// Reset all courses/progress/registrations
app.post('/api/courses/reset', (req, res) => {
  if (Array.isArray(storeState.courses)) {
    storeState.courses.forEach(c => {
      if (c && c.id) uniquePush(storeState.deletedCourseIds, c.id);
    });
  }
  const extraDeleted = Array.isArray(req.body && req.body.deletedCourseIds) ? req.body.deletedCourseIds : [];
  extraDeleted.forEach(id => uniquePush(storeState.deletedCourseIds, id));

  storeState.courses = [];
  storeState.progress = {};
  storeState.registrations = [];

  persistStoreState();
  broadcastEvent('courses-updated');
  broadcastEvent('progress-updated');
  broadcastEvent('registrations-updated');
  return res.json({ success: true });
});

// Students endpoints
app.post('/api/students', (req, res) => {
  const student = req.body && req.body.student ? req.body.student : req.body;
  if (!student || typeof student !== 'object' || (!student.id && !student.email && !student.sucCode)) {
    return res.status(400).json({ error: 'Invalid student payload.' });
  }

  const sId = student.id ? String(student.id) : '';
  const sSuc = student.sucCode ? String(student.sucCode).trim().toUpperCase() : '';
  const sEmail = student.email ? String(student.email).trim().toLowerCase() : '';

  storeState.deletedStudentKeys = storeState.deletedStudentKeys.filter(k =>
    k !== `id:${sId}` && k !== `suc:${sSuc}` && k !== `email:${sEmail}`
  );

  const idx = storeState.students.findIndex(s =>
    s && (
      (sId && s.id === sId) ||
      (sSuc && s.sucCode && s.sucCode.toUpperCase() === sSuc) ||
      (sEmail && s.email && s.email.toLowerCase() === sEmail)
    )
  );

  if (idx >= 0) {
    storeState.students[idx] = { ...storeState.students[idx], ...student };
  } else {
    storeState.students.push(student);
  }

  persistStoreState();
  broadcastEvent('students-updated');
  return res.json({ success: true, student });
});

app.put('/api/students/sync', (req, res) => {
  const incoming = Array.isArray(req.body && req.body.students) ? req.body.students : [];
  const deletedSet = new Set(storeState.deletedStudentKeys);
  const merged = new Map();

  const isDeleted = (s) => {
    const sId = s.id ? String(s.id) : '';
    const sSuc = s.sucCode ? String(s.sucCode).trim().toUpperCase() : '';
    const sEmail = s.email ? String(s.email).trim().toLowerCase() : '';
    return (sId && deletedSet.has(`id:${sId}`)) ||
      (sSuc && deletedSet.has(`suc:${sSuc}`)) ||
      (sEmail && deletedSet.has(`email:${sEmail}`));
  };

  storeState.students.forEach(s => {
    if (s && !isDeleted(s)) merged.set(s.id || s.sucCode || s.email, s);
  });
  incoming.forEach(s => {
    if (s && !isDeleted(s)) merged.set(s.id || s.sucCode || s.email, s);
  });

  storeState.students = Array.from(merged.values());
  persistStoreState();
  broadcastEvent('students-updated');
  return res.json({ success: true, students: storeState.students });
});

app.post('/api/students/delete', (req, res) => {
  const { studentId = '', registrationId = '', sucCode = '', email = '' } = req.body || {};
  const normId = String(studentId || '').trim();
  const normRegId = String(registrationId || '').trim();
  const normSuc = String(sucCode || '').trim().toUpperCase();
  const normEmail = String(email || '').trim().toLowerCase();

  if (normId) uniquePush(storeState.deletedStudentKeys, `id:${normId}`);
  if (normSuc && normSuc !== 'N/A') uniquePush(storeState.deletedStudentKeys, `suc:${normSuc}`);
  if (normEmail && normEmail !== 'n/a') uniquePush(storeState.deletedStudentKeys, `email:${normEmail}`);
  if (normRegId) uniquePush(storeState.deletedRegistrationIds, normRegId);

  const matchesTarget = (rec) => {
    if (!rec || typeof rec !== 'object') return false;
    const recId = rec.id ? String(rec.id).trim() : '';
    const recStudentId = rec.studentId ? String(rec.studentId).trim() : '';
    const recSuc = rec.sucCode ? String(rec.sucCode).trim().toUpperCase() : '';
    const recEmail = rec.email ? String(rec.email).trim().toLowerCase() : '';
    return (
      (normId && (recId === normId || recStudentId === normId)) ||
      (normSuc && normSuc !== 'N/A' && recSuc === normSuc) ||
      (normEmail && normEmail !== 'n/a' && recEmail === normEmail)
    );
  };

  storeState.students = storeState.students.filter(s => !matchesTarget(s));
  storeState.registrations = storeState.registrations.filter(r => {
    if (!r) return false;
    if (normRegId && r.id === normRegId) return false;
    return !matchesTarget(r);
  });

  persistStoreState();
  broadcastEvent('students-updated');
  broadcastEvent('registrations-updated');
  return res.json({ success: true });
});

// Registrations endpoints
app.post('/api/registrations', (req, res) => {
  const reg = req.body && req.body.registration ? req.body.registration : req.body;
  if (!reg || typeof reg !== 'object' || !reg.courseId) {
    return res.status(400).json({ error: 'Invalid registration payload.' });
  }

  if (reg.id) {
    storeState.deletedRegistrationIds = storeState.deletedRegistrationIds.filter(id => id !== reg.id);
  }

  const idx = storeState.registrations.findIndex(r =>
    r && r.courseId === reg.courseId && (
      (r.sucCode && reg.sucCode && r.sucCode === reg.sucCode) ||
      (r.email && reg.email && r.email === reg.email) ||
      (r.studentId && reg.studentId && r.studentId === reg.studentId)
    )
  );

  if (idx >= 0) {
    storeState.registrations[idx] = reg;
  } else {
    storeState.registrations.push(reg);
  }

  persistStoreState();
  broadcastEvent('registrations-updated');
  return res.json({ success: true, registration: reg });
});

app.put('/api/registrations/sync', (req, res) => {
  const incoming = Array.isArray(req.body && req.body.registrations) ? req.body.registrations : [];
  const deletedRegSet = new Set(storeState.deletedRegistrationIds);
  const deletedStudentSet = new Set(storeState.deletedStudentKeys);
  const merged = new Map();

  const isValid = (r) => {
    if (!r || typeof r !== 'object') return false;
    if (r.id && deletedRegSet.has(String(r.id))) return false;
    const sId = r.studentId ? String(r.studentId).trim() : '';
    const sSuc = r.sucCode ? String(r.sucCode).trim().toUpperCase() : '';
    const sEmail = r.email ? String(r.email).trim().toLowerCase() : '';
    if ((sId && deletedStudentSet.has(`id:${sId}`)) ||
      (sSuc && deletedStudentSet.has(`suc:${sSuc}`)) ||
      (sEmail && deletedStudentSet.has(`email:${sEmail}`))) {
      return false;
    }
    return true;
  };

  storeState.registrations.forEach(r => {
    if (isValid(r)) merged.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r);
  });
  incoming.forEach(r => {
    if (isValid(r)) merged.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r);
  });

  storeState.registrations = Array.from(merged.values());
  persistStoreState();
  broadcastEvent('registrations-updated');
  return res.json({ success: true, registrations: storeState.registrations });
});

app.post('/api/registrations/remove', (req, res) => {
  const { registrationId = '', courseId = '', studentId = '', sucCode = '', email = '' } = req.body || {};
  const normRegId = String(registrationId || '').trim();
  const normCourseId = String(courseId || '').trim();
  const normSuc = String(sucCode || '').trim().toUpperCase();
  const normEmail = String(email || '').trim().toLowerCase();
  const normStudentId = String(studentId || '').trim();

  if (normRegId) uniquePush(storeState.deletedRegistrationIds, normRegId);

  storeState.registrations = storeState.registrations.filter(r => {
    if (!r) return false;
    if (normRegId && r.id === normRegId) return false;
    if (!normRegId && normCourseId && r.courseId === normCourseId) {
      const sameStudent = (normStudentId && r.studentId === normStudentId) ||
        (normSuc && r.sucCode && r.sucCode.toUpperCase() === normSuc) ||
        (normEmail && r.email && r.email.toLowerCase() === normEmail);
      if (sameStudent) return false;
    }
    return true;
  });

  persistStoreState();
  broadcastEvent('registrations-updated');
  return res.json({ success: true });
});

// Progress endpoint
app.post('/api/progress/:key', (req, res) => {
  const key = String(req.params.key || '').trim();
  const data = req.body && req.body.progress ? req.body.progress : req.body;
  if (!key || !data || typeof data !== 'object') {
    return res.status(400).json({ error: 'Invalid progress payload.' });
  }

  storeState.progress[key] = data;
  persistStoreState();
  broadcastEvent('progress-updated', { key });
  return res.json({ success: true });
});

// Site settings endpoint
app.put('/api/site-settings', (req, res) => {
  const updates = req.body && typeof req.body === 'object' ? req.body : {};
  storeState.siteSettings = {
    ...storeState.siteSettings,
    ...updates
  };
  persistStoreState();
  broadcastEvent('site-settings-updated');
  return res.json({ success: true, siteSettings: storeState.siteSettings });
});

// Admin profile endpoint
app.put('/api/admin-profile', (req, res) => {
  const profile = req.body && typeof req.body === 'object' ? req.body : null;
  if (!profile) return res.status(400).json({ error: 'Invalid admin profile.' });

  storeState.adminProfile = {
    ...(storeState.adminProfile || {}),
    ...profile
  };
  persistStoreState();
  broadcastEvent('admin-profile-updated');
  return res.json({ success: true, adminProfile: storeState.adminProfile });
});

app.get('/api/firebase-config', (req, res) => {
  const appletConfigPath = path.join(__dirname, 'firebase-applet-config.json');
  try {
    if (fs.existsSync(appletConfigPath)) {
      const raw = fs.readFileSync(appletConfigPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.apiKey && parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return res.json({
          configured: true,
          config: {
            apiKey: parsed.apiKey || '',
            authDomain: parsed.authDomain || '',
            projectId: parsed.projectId || '',
            firestoreDatabaseId: parsed.firestoreDatabaseId || '',
            storageBucket: parsed.storageBucket || '',
            messagingSenderId: parsed.messagingSenderId || '',
            appId: parsed.appId || '',
            measurementId: parsed.measurementId || ''
          }
        });
      }
    }
  } catch (err) {
    console.warn('Could not read firebase-applet-config.json:', err.message);
  }

  const apiKey = process.env.FIREBASE_API_KEY || '';
  if (!apiKey) {
    return res.json({ configured: false });
  }

  return res.json({
    configured: true,
    config: {
      apiKey,
      authDomain: process.env.FIREBASE_AUTH_DOMAIN || '',
      databaseURL: process.env.FIREBASE_DATABASE_URL || '',
      projectId: process.env.FIREBASE_PROJECT_ID || '',
      firestoreDatabaseId: process.env.FIREBASE_FIRESTORE_DATABASE_ID || '',
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
      appId: process.env.FIREBASE_APP_ID || '',
      measurementId: process.env.FIREBASE_MEASUREMENT_ID || ''
    }
  });
});

app.get('/api/abhyas/student/:sucCode', async (req, res) => {
  const rawInput = String(req.params.sucCode || '').trim();
  const digitsOnly = rawInput.replace(/\D/g, '');
  if (digitsOnly.length < 10) {
    return res.status(400).json({
      status: 'error',
      message: 'Please enter a valid 10-digit Abhyas SUC number.'
    });
  }
  const sucCode = digitsOnly.slice(-10);

  const headers = {
    'User-Agent': 'Mozilla/5.0',
    'Accept': 'application/json'
  };

  const fetchJsonWithTimeout = async (url) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal
      });
      if (!resp.ok) return null;
      return await resp.json();
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const [regPayload, msPayload] = await Promise.all([
      fetchJsonWithTimeout(`https://analysis.aditya.ac.in/aep/api/studentreg/getbyid/${encodeURIComponent(sucCode)}`),
      fetchJsonWithTimeout(`https://touchstone.aditya.ac.in/degree/v23/touchstoneapi/milestones/${encodeURIComponent(sucCode)}`)
    ]);

    let name = '';
    let suc = '';
    let email = '';
    let group = '';

    const regRec = Array.isArray(regPayload) ? regPayload[0] : (regPayload && typeof regPayload === 'object' ? regPayload : null);
    if (regRec) {
      const info = Array.isArray(regRec.studentinfo) && regRec.studentinfo[0] ? regRec.studentinfo[0] : {};
      name = String(info.student_name || regRec.studentname || regRec.student_name || regRec.name || '').trim();
      suc = String(info.student_no || regRec.suc || regRec.student_no || '').trim();
      email = String(info.email || regRec.studentemail || regRec.email || '').trim().toLowerCase();
      group = String(info.section_name || info.section || regRec.section_name || regRec.section || info.group || regRec.group || info.course_name || '').trim();
    }

    const msRec = Array.isArray(msPayload) ? msPayload[0] : (msPayload && typeof msPayload === 'object' ? msPayload : null);
    if (msRec) {
      if (!name) name = String(msRec.studentname || msRec.student_name || msRec.name || '').trim();
      if (!suc) suc = String(msRec.suc || msRec.student_no || '').trim();
      if (!email) email = String(msRec.studentemail || msRec.email || '').trim().toLowerCase();
      if (!group) group = String(msRec.section || msRec.section_name || msRec.group || '').trim();
    }

    if (name || suc || email || group) {
      return res.json({
        status: 'success',
        data: {
          name,
          sucCode: suc || sucCode,
          email,
          group
        }
      });
    }

    return res.status(404).json({
      status: 'error',
      message: `No student records found for SUC Code: ${sucCode}. Please check your code.`
    });
  } catch (err) {
    return res.status(502).json({
      status: 'error',
      message: 'Unable to reach student verification service right now. Please try again.'
    });
  }
});

app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

app.get('/admin/', (req, res) => {
  res.redirect('/admin');
});

app.get('/exam', (req, res) => {
  res.sendFile(path.join(__dirname, 'exam.html'));
});

app.get('/exam/', (req, res) => {
  res.redirect('/exam');
});

app.listen(PORT, HOST, () => {
  console.log(`useas Courses server listening at http://${HOST}:${PORT}`);
});
