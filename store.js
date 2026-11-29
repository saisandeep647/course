/**
 * useas - Data Store & State Management Module (store.js)
 * Safely merges LocalStorage + Firebase Realtime Database so newly created courses & videos never get overwritten.
 */

const STORAGE_KEYS = {
    COURSES: 'useas_courses_v1',
    PROGRESS: 'useas_progress_v1',
    STUDENTS: 'useas_students_v1',
    CURRENT_STUDENT: 'useas_current_student_v1',
    REGISTRATIONS: 'useas_registrations_v1',
    ADMIN_PROFILE: 'useas_admin_profile_v1',
    ADMIN_SESSION: 'useas_admin_session_v1',
    SITE_SETTINGS: 'useas_site_settings_v1',
    DIRTY_COURSES: 'useas_dirty_courses_v1'
};

const DEFAULT_SITE_SETTINGS = {
    showAbhyasLogin: false,
    showStudentSucField: false
};

const DEFAULT_ADMIN_PROFILE = {
    email: 'ssrdevelopers@gmail.com',
    name: 'SSR Developers Admin',
    password: 'adminpassword',
    photo: ''
};

const DEFAULT_THUMB_FULLSTACK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Cdefs%3E%3ClinearGradient id='g1' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%234338ca'/%3E%3Cstop offset='100%25' stop-color='%237c3aed'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='450' fill='url(%23g1)'/%3E%3Ccircle cx='680' cy='90' r='120' fill='rgba(255,255,255,0.08)'/%3E%3Ccircle cx='120' cy='380' r='140' fill='rgba(255,255,255,0.06)'/%3E%3Ctext x='60' y='205' fill='%23ffffff' font-family='Arial,sans-serif' font-size='44' font-weight='bold'%3EFull-Stack Web Dev%3C/text%3E%3Ctext x='60' y='258' fill='%23e0e7ff' font-family='Arial,sans-serif' font-size='24'%3EHTML · CSS · JavaScript · React · Node.js%3C/text%3E%3C/svg%3E";
const DEFAULT_THUMB_PYTHON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Cdefs%3E%3ClinearGradient id='g2' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%230284c7'/%3E%3Cstop offset='100%25' stop-color='%234f46e5'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='450' fill='url(%23g2)'/%3E%3Ccircle cx='690' cy='360' r='130' fill='rgba(255,255,255,0.08)'/%3E%3Ccircle cx='110' cy='90' r='110' fill='rgba(255,255,255,0.06)'/%3E%3Ctext x='60' y='205' fill='%23ffffff' font-family='Arial,sans-serif' font-size='44' font-weight='bold'%3EPython Essentials%3C/text%3E%3Ctext x='60' y='258' fill='%23dbeafe' font-family='Arial,sans-serif' font-size='24'%3ECore Syntax · Data Structures · Practice%3C/text%3E%3C/svg%3E";

const DEFAULT_COURSES = [
    {
        id: 'course-101',
        title: 'Full-Stack Web Development Bootcamp',
        category: 'Web Development',
        level: 'Beginner',
        isTop: true,
        isScrolling: true,
        isPublished: true,
        thumbnail: DEFAULT_THUMB_FULLSTACK,
        description: 'Learn HTML, CSS, JavaScript, React, and Node.js to build modern web applications from scratch.',
        lessons: [
            {
                id: 'les-101-1',
                type: 'video',
                title: '1. HTML5 & CSS3 Masterclass (Video)',
                videoUrl: 'https://www.youtube.com/watch?v=G3e-cpL7ofc',
                videoId: 'G3e-cpL7ofc',
                duration: '15 mins',
                description: 'Introduction to document structures, semantic markup, CSS Grid and Flexbox.'
            },
            {
                id: 'les-101-2',
                type: 'test',
                title: '2. HTML & Web Architecture Proctored Test (Exam)',
                duration: '15 mins',
                description: 'Proctored online examination on HTML5 semantics and modern web browser architecture.',
                examData: {
                    durationMins: 15,
                    passPercentage: 60,
                    instructions: 'Rules: No cheating allowed. Camera & microphone MUST be active throughout the test. Tab switching is strictly monitored and flagged.',
                    questions: [
                        {
                            id: 'q1',
                            question: 'What does HTML stand for?',
                            options: [
                                'Hyper Text Markup Language',
                                'High Tech Modern Language',
                                'Hyperlink Text Machine Language',
                                'Home Tool Markup Language'
                            ],
                            correctAnswer: 0
                        },
                        {
                            id: 'q2',
                            question: 'Which HTML element is used for the largest heading?',
                            options: ['<heading>', '<h6>', '<h1>', '<head>'],
                            correctAnswer: 2
                        },
                        {
                            id: 'q3',
                            question: 'What is the correct HTML element for inserting a line break?',
                            options: ['<break>', '<br>', '<lb>', '<newline>'],
                            correctAnswer: 1
                        }
                    ]
                }
            },
            {
                id: 'les-101-3',
                type: 'text',
                title: '3. Modern Frontend Architecture Notes (Article)',
                duration: '5 mins',
                description: 'Essential reading on Component-Based Architecture and State Management.',
                textContent: '### Modern Web Architecture Overview\n\nModern frontend web applications rely on key principles:\n\n1. **Component-Driven Architecture**: Building user interfaces using small, isolated, and reusable component blocks.\n2. **Declarative State Management**: Keeping state localized or central while automatically re-rendering target DOM trees.\n3. **Single Page Applications (SPAs)**: Routing client-side without full page reloads to maximize user experience speed.'
            }
        ]
    },
    {
        id: 'course-102',
        title: 'Python Programming Essentials',
        category: 'Programming',
        level: 'All Levels',
        isTop: false,
        isScrolling: true,
        isPublished: true,
        thumbnail: DEFAULT_THUMB_PYTHON,
        description: 'Master Python fundamentals, data structures, object-oriented programming, and automation scripts.',
        lessons: [
            {
                id: 'les-102-1',
                type: 'video',
                title: '1. Python Installation & Fundamentals',
                videoUrl: 'https://www.youtube.com/watch?v=rfscVS0vtbw',
                videoId: 'rfscVS0vtbw',
                duration: '12 mins',
                description: 'Setting up Python environment, variables, data types, and basic operations.'
            },
            {
                id: 'les-102-2',
                type: 'test',
                title: '2. Python Core Knowledge Test',
                duration: '10 mins',
                description: 'Assess your knowledge of Python variables, data structures, and loop statements.',
                examData: {
                    durationMins: 10,
                    passPercentage: 60,
                    instructions: 'Camera and microphone must be enabled. No switching tabs or opening external search tools.',
                    questions: [
                        {
                            id: 'py-q1',
                            question: 'What keyword is used to define a function in Python?',
                            options: ['func', 'def', 'function', 'create'],
                            correctAnswer: 1
                        },
                        {
                            id: 'py-q2',
                            question: 'Which data type is mutable in Python?',
                            options: ['Tuple', 'String', 'List', 'Integer'],
                            correctAnswer: 2
                        }
                    ]
                }
            }
        ]
    }
];

class StoreManager {
    constructor() {
        this.courses = [];
        this.progress = {};
        this.students = [];
        this.registrations = [];
        this.currentStudent = null;
        this.adminProfile = { ...DEFAULT_ADMIN_PROFILE };
        this.siteSettings = { ...DEFAULT_SITE_SETTINGS };
        this.firebaseAttached = false;
        this.deletedCourseIds = new Set();
        this.dirtyCourseIds = new Set();
        this.deletedStudentKeys = new Set();
        this.deletedRegistrationIds = new Set();
        this._pendingRegistrationIds = new Set();
        this._adminAuthenticated = false;
        this._lastServerSyncAt = 0;
        this._serverApiAvailable = null;
        this._serverEventSource = null;
        this._syncInFlight = null;
        this._cloudCoursesSynced = false;
        this._cloudHadCourses = false;
        this._cloudSiteSettingsExists = false;
        this._cloudSettingsSynced = false;
        this._cloudRegistrationsSynced = false;
        this._lastCloudCoursesPayload = null;
        this._lastCloudSyncPromise = Promise.resolve({ ok: true, reason: 'idle' });
        this._resolveCloudInitialCourses = null;
        this._cloudInitialCoursesPromise = new Promise((resolve) => {
            this._resolveCloudInitialCourses = resolve;
        });

        this.initStore();
        const serverReady = this.setupServerSync();
        this.setupFirebaseSync();
        this.readyPromise = Promise.all([
            serverReady,
            new Promise((resolve) => {
                let done = false;
                const finish = () => {
                    if (!done) {
                        done = true;
                        resolve();
                    }
                };
                this._cloudInitialCoursesPromise.then(finish);
                setTimeout(finish, 3500);
            })
        ]);
    }

    initStore() {
        try {
            const savedSettings = localStorage.getItem(STORAGE_KEYS.SITE_SETTINGS);
            if (savedSettings) {
                this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(savedSettings) };
            } else {
                this.siteSettings = { ...DEFAULT_SITE_SETTINGS };
                localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings));
            }

            const savedAdmin = localStorage.getItem(STORAGE_KEYS.ADMIN_PROFILE);
            if (savedAdmin) {
                this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...JSON.parse(savedAdmin) };
            } else {
                this.adminProfile = { ...DEFAULT_ADMIN_PROFILE };
                localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile));
            }

            const savedCourses = localStorage.getItem(STORAGE_KEYS.COURSES);
            if (savedCourses !== null) {
                const parsed = JSON.parse(savedCourses);
                const defaultThumbMap = new Map(DEFAULT_COURSES.map(dc => [dc.id, dc.thumbnail]));
                this.courses = Array.isArray(parsed)
                    ? parsed
                        .filter(c => c && typeof c === 'object' && c.id)
                        .map(c => {
                            if (typeof c.thumbnail === 'string' && c.thumbnail.startsWith('/src/assets/images/')) {
                                return { ...c, thumbnail: defaultThumbMap.get(c.id) || DEFAULT_THUMB_FULLSTACK };
                            }
                            return c;
                        })
                    : [];
            } else {
                this.courses = [...DEFAULT_COURSES];
                localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
            }

            const savedProgress = localStorage.getItem(STORAGE_KEYS.PROGRESS);
            this.progress = savedProgress ? JSON.parse(savedProgress) : {};

            const savedStudents = localStorage.getItem(STORAGE_KEYS.STUDENTS);
            this.students = savedStudents ? JSON.parse(savedStudents) : [];

            const savedCurrentStudent = localStorage.getItem(STORAGE_KEYS.CURRENT_STUDENT);
            this.currentStudent = savedCurrentStudent ? JSON.parse(savedCurrentStudent) : null;

            const savedRegistrations = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
            this.registrations = savedRegistrations ? JSON.parse(savedRegistrations) : [];

            const savedDirtyCourses = localStorage.getItem(STORAGE_KEYS.DIRTY_COURSES);
            if (savedDirtyCourses) {
                const parsedDirty = JSON.parse(savedDirtyCourses);
                if (Array.isArray(parsedDirty)) {
                    this.dirtyCourseIds = new Set(parsedDirty.filter(Boolean));
                }
            }
        } catch (e) {
            console.error('Store initialization error:', e);
            this.courses = [...DEFAULT_COURSES];
            this.progress = {};
            this.students = [];
            this.currentStudent = null;
            this.registrations = [];
            this.adminProfile = { ...DEFAULT_ADMIN_PROFILE };
            this.siteSettings = { ...DEFAULT_SITE_SETTINGS };
        }
    }

    ready() {
        return this.readyPromise || Promise.resolve();
    }

    _persistDirtyCourses() {
        try {
            localStorage.setItem(STORAGE_KEYS.DIRTY_COURSES, JSON.stringify(Array.from(this.dirtyCourseIds)));
        } catch (e) {}
    }

    _markCourseDirty(courseId) {
        if (!courseId) return;
        this.dirtyCourseIds.add(courseId);
        this._persistDirtyCourses();
    }

    _clearCourseDirty(courseId) {
        if (!courseId) return;
        if (this.dirtyCourseIds.delete(courseId)) {
            this._persistDirtyCourses();
        }
    }

    _safeCloudCall(promiseOrValue) {
        try {
            return Promise.resolve(promiseOrValue).catch((err) => {
                console.warn('Cloud sync operation warning:', err && err.message ? err.message : err);
                return false;
            });
        } catch (err) {
            return Promise.resolve(false);
        }
    }

    isAdminCloudConnected() {
        return Boolean(
            typeof window !== 'undefined' &&
            window.UseasFirebase &&
            typeof window.UseasFirebase.isCurrentUserAdmin === 'function' &&
            window.UseasFirebase.isCurrentUserAdmin()
        );
    }

    waitForLastCloudSync() {
        return this._lastCloudSyncPromise || Promise.resolve({ ok: false, reason: 'idle' });
    }

    _syncCourseToCloud(course) {
        if (!course || !course.id) {
            const p = Promise.resolve({ ok: false, reason: 'invalid-course' });
            this._lastCloudSyncPromise = p;
            return p;
        }
        if (typeof window === 'undefined' || !window.UseasFirebase) {
            this._markCourseDirty(course.id);
            const p = Promise.resolve({ ok: false, reason: 'firebase-unavailable' });
            this._lastCloudSyncPromise = p;
            return p;
        }
        if (!this.isAdminCloudConnected()) {
            this._markCourseDirty(course.id);
            const p = Promise.resolve({ ok: false, reason: 'not-admin-auth' });
            this._lastCloudSyncPromise = p;
            return p;
        }

        const p = (async () => {
            try {
                const rawThumb = course.thumbnail ? String(course.thumbnail) : '';
                const needsImageUpgrade = rawThumb.startsWith('/uploads/') || (rawThumb.startsWith('data:image/') && rawThumb.length > 185000);
                if (needsImageUpgrade) {
                    const cloudThumb = await this.resolveImageForCloud(rawThumb);
                    if (cloudThumb && cloudThumb !== course.thumbnail) {
                        course.thumbnail = cloudThumb;
                        try { localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses)); } catch (e) {}
                    }
                }
                const saved = await window.UseasFirebase.saveCourseToCloud(course);
                if (saved) {
                    this._clearCourseDirty(course.id);
                    return { ok: true, reason: 'synced' };
                }
                this._markCourseDirty(course.id);
                return { ok: false, reason: 'not-saved' };
            } catch (err) {
                this._markCourseDirty(course.id);
                const msg = err && err.message ? err.message : 'Cloud write failed';
                console.warn('Course cloud sync failed:', msg);
                return { ok: false, reason: 'error', error: msg };
            }
        })();
        this._lastCloudSyncPromise = p;
        return p;
    }

    normalizeImageUrl(rawUrl) {
        if (!rawUrl) return '';
        let trimmed = String(rawUrl).trim().replace(/^["']+|["']+$/g, '').trim();
        if (!trimmed) return '';

        // Allow local paths and inline image data URLs
        if (trimmed.startsWith('data:image/') || trimmed.startsWith('/uploads/') || trimmed.startsWith('./') || trimmed.startsWith('/')) {
            return trimmed;
        }

        // Convert Google Drive share links into direct thumbnail image URLs
        const driveMatch = trimmed.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([a-zA-Z0-9_-]{15,})/i);
        if (driveMatch && driveMatch[1]) {
            return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w1000`;
        }

        // Convert Dropbox share links into raw image URLs
        if (/dropbox\.com/i.test(trimmed)) {
            if (/[?&]dl=0/i.test(trimmed)) {
                return trimmed.replace(/([?&])dl=0/i, '$1raw=1');
            }
            if (!/[?&]raw=1/i.test(trimmed)) {
                return trimmed + (trimmed.includes('?') ? '&raw=1' : '?raw=1');
            }
        }

        // Convert YouTube video URLs pasted as thumbnail into YouTube thumbnail image
        const ytId = this.extractYoutubeId(trimmed);
        if (ytId && /youtu\.?be/i.test(trimmed)) {
            return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
        }

        return trimmed;
    }

    async uploadImageDataUrl(dataUrl, filename = 'course-thumb.jpg') {
        if (!dataUrl || typeof dataUrl !== 'string') return '';
        // Inline compact data URLs load reliably across all devices and origins (dev & shared URLs)
        if (dataUrl.startsWith('data:image/') && dataUrl.length <= 185000) {
            return dataUrl;
        }
        if (typeof window !== 'undefined' && window.UseasFirebase &&
            typeof window.UseasFirebase.saveCourseImageToCloud === 'function' &&
            typeof window.UseasFirebase.isCurrentUserAdmin === 'function' &&
            window.UseasFirebase.isCurrentUserAdmin()) {
            try {
                const cloudRef = await window.UseasFirebase.saveCourseImageToCloud(dataUrl);
                if (cloudRef) return cloudRef;
            } catch (e) {}
        }
        try {
            const resp = await fetch('/api/upload-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ dataUrl, filename })
            });
            if (resp.ok) {
                const json = await resp.json();
                if (json && json.url) return json.url;
            }
        } catch (e) {}
        return dataUrl;
    }

    async resolveImageForCloud(rawThumb) {
        const val = String(rawThumb || '').trim();
        if (!val || val.startsWith('firestore-img://') || /^https?:\/\//i.test(val)) {
            return val;
        }
        if (val.startsWith('data:image/')) {
            if (val.length <= 185000) return val;
            return await this.uploadImageDataUrl(val, 'course-thumb.jpg');
        }
        // Convert origin-bound /uploads/... images into cross-device data URL or Firestore image doc
        if (val.startsWith('/uploads/') && typeof fetch === 'function' && typeof Image !== 'undefined') {
            try {
                const resp = await fetch(val);
                if (!resp.ok) return val;
                const blob = await resp.blob();
                const dataUrl = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result || ''));
                    reader.onerror = () => resolve('');
                    reader.readAsDataURL(blob);
                });
                if (!dataUrl) return val;
                if (dataUrl.length <= 185000) return dataUrl;
                const compressed = await new Promise((resolve) => {
                    const img = new Image();
                    img.onload = () => {
                        try {
                            const maxW = 900;
                            const maxH = 506;
                            const scale = Math.min(1, maxW / (img.naturalWidth || maxW), maxH / (img.naturalHeight || maxH));
                            const w = Math.max(200, Math.round((img.naturalWidth || maxW) * scale));
                            const h = Math.max(112, Math.round((img.naturalHeight || maxH) * scale));
                            const canvas = document.createElement('canvas');
                            canvas.width = w;
                            canvas.height = h;
                            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                            resolve(canvas.toDataURL('image/jpeg', 0.8));
                        } catch (e) {
                            resolve(dataUrl);
                        }
                    };
                    img.onerror = () => resolve(dataUrl);
                    img.src = dataUrl;
                });
                return await this.uploadImageDataUrl(compressed, 'course-thumb.jpg');
            } catch (e) {
                return val;
            }
        }
        return val;
    }

    _sendServerRequest(url, method = 'POST', body = undefined) {
        if (typeof window === 'undefined' || typeof fetch !== 'function') return Promise.resolve(null);
        if (this._serverApiAvailable === false) return Promise.resolve(null);
        const options = {
            method,
            headers: { 'Content-Type': 'application/json' },
            keepalive: true
        };
        if (body !== undefined) {
            options.body = JSON.stringify(body);
        }
        return fetch(url, options)
            .then(r => {
                if (r.status === 404 || r.status === 405) {
                    this._serverApiAvailable = false;
                    return null;
                }
                return r.ok ? r.json() : null;
            })
            .catch(() => null);
    }

    applyServerSnapshot(serverData) {
        if (!serverData || typeof serverData !== 'object') return;

        if (Array.isArray(serverData.deletedCourseIds)) {
            serverData.deletedCourseIds.forEach(id => this.deletedCourseIds.add(id));
        }
        if (Array.isArray(serverData.deletedStudentKeys)) {
            serverData.deletedStudentKeys.forEach(k => this.deletedStudentKeys.add(k));
        }
        if (Array.isArray(serverData.deletedRegistrationIds)) {
            serverData.deletedRegistrationIds.forEach(id => this.deletedRegistrationIds.add(id));
        }

        // 1. Admin profile
        if (serverData.adminProfile && typeof serverData.adminProfile === 'object' && serverData.adminProfile.email) {
            this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...serverData.adminProfile };
            try { localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('admin-profile-updated'));
        } else if (this.adminProfile) {
            this._sendServerRequest('/api/admin-profile', 'PUT', this.adminProfile);
        }

        // 2. Site settings (do not let local Express store.json overwrite live Firestore settings)
        if (!this._cloudSettingsSynced && serverData.siteSettings && typeof serverData.siteSettings === 'object') {
            this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...serverData.siteSettings };
            try { localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('site-settings-updated'));
        }

        // 3. Courses (when Firestore cloud courses are synced, Firestore is authoritative across all devices)
        if (!this._cloudCoursesSynced) {
            const localCourses = this.getCourses();
            if (serverData.courses === null) {
                if (localCourses.length > 0) {
                    this._sendServerRequest('/api/courses/sync', 'PUT', { courses: localCourses });
                }
            } else if (Array.isArray(serverData.courses)) {
                const validServer = serverData.courses.filter(c => c && typeof c === 'object' && c.id && !this.deletedCourseIds.has(c.id));
                const mergedMap = new Map();
                validServer.forEach(c => mergedMap.set(c.id, c));

                let needsPushBack = false;
                localCourses.forEach(localC => {
                    if (!localC || !localC.id || this.deletedCourseIds.has(localC.id)) return;
                    const serverC = mergedMap.get(localC.id);
                    if (!serverC && localC.updatedAt) {
                        mergedMap.set(localC.id, localC);
                        needsPushBack = true;
                    } else if (serverC && (localC.updatedAt || 0) > (serverC.updatedAt || 0)) {
                        mergedMap.set(localC.id, localC);
                        needsPushBack = true;
                    }
                });

                this.courses = Array.from(mergedMap.values());
                try { localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses)); } catch (e) {}
                if (needsPushBack) {
                    this._sendServerRequest('/api/courses/sync', 'PUT', { courses: this.courses });
                }
                window.dispatchEvent(new CustomEvent('courses-updated'));
            }
        }

        // 4. Students
        if (Array.isArray(serverData.students)) {
            const isDeletedStudent = (s) => {
                if (!s || typeof s !== 'object') return true;
                const sId = s.id ? String(s.id) : '';
                const sSuc = s.sucCode ? String(s.sucCode).trim().toUpperCase() : '';
                const sEmail = s.email ? String(s.email).trim().toLowerCase() : '';
                return (sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
                    (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
                    (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`));
            };

            const mergedStudents = new Map();
            this.getStudents().forEach(s => {
                if (!isDeletedStudent(s)) mergedStudents.set(s.id || s.sucCode || s.email, s);
            });
            serverData.students.forEach(s => {
                if (!isDeletedStudent(s)) mergedStudents.set(s.id || s.sucCode || s.email, s);
            });

            const nextStudents = Array.from(mergedStudents.values());
            const localCount = this.getStudents().filter(s => !isDeletedStudent(s)).length;
            this.students = nextStudents;
            try { localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students)); } catch (e) {}

            if (localCount > serverData.students.length) {
                this._sendServerRequest('/api/students/sync', 'PUT', { students: this.students });
            }

            if (this.currentStudent) {
                if (isDeletedStudent(this.currentStudent)) {
                    this.currentStudent = null;
                    try { localStorage.removeItem(STORAGE_KEYS.CURRENT_STUDENT); } catch (e) {}
                } else {
                    const updated = this.students.find(s =>
                        s.id === this.currentStudent.id ||
                        (s.uid && this.currentStudent.uid && s.uid === this.currentStudent.uid) ||
                        (s.sucCode && this.currentStudent.sucCode && s.sucCode.toLowerCase() === this.currentStudent.sucCode.toLowerCase()) ||
                        (s.email && this.currentStudent.email && s.email.toLowerCase() === this.currentStudent.email.toLowerCase())
                    );
                    if (updated) {
                        this.currentStudent = updated;
                        try { localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updated)); } catch (e) {}
                    }
                }
            }
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }

        // 5. Registrations
        if (!this._cloudRegistrationsSynced && Array.isArray(serverData.registrations)) {
            const isValidReg = (r) => {
                if (!r || typeof r !== 'object') return false;
                const rId = r.id ? String(r.id) : '';
                if (rId && this.deletedRegistrationIds.has(rId)) return false;
                const sId = r.studentId ? String(r.studentId) : '';
                const sSuc = r.sucCode ? String(r.sucCode).trim().toUpperCase() : '';
                const sEmail = r.email ? String(r.email).trim().toLowerCase() : '';
                if ((sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
                    (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
                    (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`))) {
                    return false;
                }
                return true;
            };

            const mergedRegs = new Map();
            this.getCourseRegistrations().forEach(r => {
                if (isValidReg(r)) mergedRegs.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r);
            });
            serverData.registrations.forEach(r => {
                if (isValidReg(r)) mergedRegs.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r);
            });

            const localRegCount = this.getCourseRegistrations().filter(isValidReg).length;
            this.registrations = Array.from(mergedRegs.values());
            try { localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations)); } catch (e) {}

            if (localRegCount > serverData.registrations.length) {
                this._sendServerRequest('/api/registrations/sync', 'PUT', { registrations: this.registrations });
            }
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }

        // 6. Progress
        if (serverData.progress && typeof serverData.progress === 'object') {
            const nextProgress = { ...this.progress };
            Object.entries(serverData.progress).forEach(([k, val]) => {
                if (k && val && typeof val === 'object') {
                    nextProgress[k] = this._mergeProgressRecord(nextProgress[k], val);
                }
            });
            this.progress = nextProgress;
            try { localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }
    }

    syncFromServer(force = false) {
        if (typeof window === 'undefined' || typeof fetch !== 'function') return Promise.resolve();
        if (this._serverApiAvailable === false) return Promise.resolve();
        const now = Date.now();
        if (!force && this._syncInFlight) return this._syncInFlight;
        if (!force && now - this._lastServerSyncAt < 1200) return Promise.resolve();

        this._lastServerSyncAt = now;
        this._syncInFlight = fetch('/api/store', { cache: 'no-store' })
            .then(resp => {
                if (resp.status === 404 || resp.status === 405) {
                    this._serverApiAvailable = false;
                    if (this._serverEventSource) {
                        try { this._serverEventSource.close(); } catch (e) {}
                        this._serverEventSource = null;
                    }
                    return null;
                }
                if (!resp.ok) return null;
                const ctype = (resp.headers.get('content-type') || '').toLowerCase();
                if (ctype && !ctype.includes('application/json')) {
                    this._serverApiAvailable = false;
                    return null;
                }
                this._serverApiAvailable = true;
                return resp.json();
            })
            .then(data => {
                if (data && typeof data === 'object') {
                    this._serverApiAvailable = true;
                    this.applyServerSnapshot(data);
                }
            })
            .catch(() => {})
            .finally(() => {
                this._syncInFlight = null;
            });
        return this._syncInFlight;
    }

    setupServerSync() {
        if (typeof window === 'undefined') return Promise.resolve();

        const initial = this.syncFromServer(true);

        initial.then(() => {
            if (this._serverApiAvailable !== true || typeof EventSource === 'undefined') return;
            try {
                if (this._serverEventSource) {
                    try { this._serverEventSource.close(); } catch (e) {}
                }
                const es = new EventSource('/api/events');
                this._serverEventSource = es;
                const handleRemoteEvent = () => {
                    this.syncFromServer(true);
                };
                ['courses-updated', 'students-updated', 'registrations-updated', 'progress-updated', 'site-settings-updated', 'admin-profile-updated']
                    .forEach(evtName => es.addEventListener(evtName, handleRemoteEvent));
            } catch (e) {}
        });

        window.addEventListener('focus', () => this.syncFromServer());
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) this.syncFromServer();
        });
        setInterval(() => {
            if (!document.hidden && this._serverApiAvailable !== false) this.syncFromServer();
        }, 15000);

        return initial;
    }

    _mergeProgressRecord(localRec, cloudRec) {
        if (!localRec || typeof localRec !== 'object') return cloudRec;
        if (!cloudRec || typeof cloudRec !== 'object') return localRec;

        const localTs = localRec.updatedAt || 0;
        const cloudTs = cloudRec.updatedAt || 0;
        const cloudIsSignificantlyNewer = cloudTs > localTs + 1000;

        const mergedCompleted = cloudIsSignificantlyNewer
            ? (Array.isArray(cloudRec.completedLessons) ? [...cloudRec.completedLessons] : [])
            : Array.from(new Set([
                ...(Array.isArray(localRec.completedLessons) ? localRec.completedLessons : []),
                ...(Array.isArray(cloudRec.completedLessons) ? cloudRec.completedLessons : [])
            ]));

        const mergedTimestamps = { ...(localRec.timestamps || {}) };
        Object.entries(cloudRec.timestamps || {}).forEach(([lesId, sec]) => {
            mergedTimestamps[lesId] = Math.max(mergedTimestamps[lesId] || 0, Number(sec) || 0);
        });

        const mergedNotes = { ...(cloudTs >= localTs ? (localRec.notes || {}) : (cloudRec.notes || {})) };
        const primaryNotes = cloudTs >= localTs ? (cloudRec.notes || {}) : (localRec.notes || {});
        Object.entries(primaryNotes).forEach(([lesId, text]) => {
            if (typeof text === 'string' && (text !== '' || mergedNotes[lesId] === undefined)) {
                mergedNotes[lesId] = text;
            }
        });

        const mergedExams = { ...(localRec.examResults || {}) };
        Object.entries(cloudRec.examResults || {}).forEach(([lesId, res]) => {
            const cur = mergedExams[lesId];
            if (!cur || (res && (res.attemptedAt || 0) >= (cur.attemptedAt || 0))) {
                mergedExams[lesId] = res;
            }
        });

        return {
            ...localRec,
            ...cloudRec,
            courseId: cloudRec.courseId || localRec.courseId,
            completedLessons: mergedCompleted,
            lastWatchedLessonId: (cloudTs >= localTs ? cloudRec.lastWatchedLessonId : localRec.lastWatchedLessonId) || cloudRec.lastWatchedLessonId || localRec.lastWatchedLessonId || null,
            timestamps: mergedTimestamps,
            notes: mergedNotes,
            examResults: mergedExams,
            updatedAt: Math.max(localTs, cloudTs)
        };
    }

    setupFirebaseSync() {
        const attachListeners = () => {
            if (typeof window === 'undefined' || !window.UseasFirebase) return;
            const fb = window.UseasFirebase;
            const isAdminCloud = typeof fb.isCurrentUserAdmin === 'function' && fb.isCurrentUserAdmin();
            this.firebaseAttached = true;

            if (isAdminCloud && typeof fb.listenAdminProfile === 'function') {
                fb.listenAdminProfile((cloudAdmin) => {
                    if (cloudAdmin && typeof cloudAdmin === 'object' && cloudAdmin.email) {
                        this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...this.adminProfile, ...cloudAdmin };
                        try { localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile)); } catch (e) {}
                        window.dispatchEvent(new CustomEvent('admin-profile-updated'));
                    } else {
                        this._safeCloudCall(fb.saveAdminProfileToCloud(this.adminProfile));
                    }
                });
            }

            const applyCloudCoursesPayload = (cloudCourses, meta = {}) => {
                const isFromCache = Boolean(meta && meta.fromCache);
                const localCourses = this.getCourses();
                const list = Array.isArray(cloudCourses) ? cloudCourses : [];
                this._lastCloudCoursesPayload = { list, meta };

                let reconciled;
                if (typeof window !== 'undefined' && window.UseasSyncUtils && typeof window.UseasSyncUtils.reconcileCloudCourses === 'function') {
                    reconciled = window.UseasSyncUtils.reconcileCloudCourses({
                        cloudCourses: list,
                        localCourses,
                        deletedCourseIds: this.deletedCourseIds,
                        dirtyCourseIds: this.dirtyCourseIds,
                        isAdminCloud,
                        isFromCache,
                        cloudSettingsExists: this._cloudSiteSettingsExists,
                        cloudHadCourses: this._cloudHadCourses,
                        cloudCoursesSynced: this._cloudCoursesSynced
                    });
                } else {
                    const validCloud = list.filter(c => c && typeof c === 'object' && c.id && !this.deletedCourseIds.has(c.id));
                    if (list.length === 0 && isFromCache && !this._cloudCoursesSynced) {
                        reconciled = { defer: true, courses: localCourses, needsSeed: false, cloudHadCourses: this._cloudHadCourses, dirtyToPush: [], authoritativeFromCloud: false };
                    } else {
                        const nextHad = this._cloudHadCourses || list.length > 0;
                        const initialized = nextHad || this._cloudSiteSettingsExists;
                        reconciled = {
                            defer: false,
                            courses: initialized ? validCloud : localCourses,
                            needsSeed: Boolean(!initialized && isAdminCloud && !isFromCache && localCourses.length > 0),
                            cloudHadCourses: nextHad,
                            dirtyToPush: [],
                            authoritativeFromCloud: Boolean(initialized && !isFromCache)
                        };
                    }
                }

                if (reconciled.defer) {
                    return;
                }

                this._cloudHadCourses = Boolean(reconciled.cloudHadCourses);

                if (reconciled.needsSeed) {
                    this._cloudCoursesSynced = true;
                    this.syncAllToCloud({ onlyDirtyWhenCloudInitialized: false });
                } else {
                    this.courses = reconciled.courses;
                    if (reconciled.authoritativeFromCloud || this._cloudHadCourses || this._cloudSiteSettingsExists) {
                        if (!isFromCache) {
                            this._cloudCoursesSynced = true;
                        }
                        try { localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses)); } catch (e) {}
                        if (isAdminCloud && !isFromCache) {
                            this._sendServerRequest('/api/courses/sync', 'PUT', { courses: this.courses, replace: true });
                        }
                    }
                    if (Array.isArray(reconciled.dirtyToPush) && reconciled.dirtyToPush.length > 0) {
                        reconciled.dirtyToPush.forEach(c => this._syncCourseToCloud(c));
                    }
                }

                if ((!isFromCache || reconciled.courses.length > 0) && typeof this._resolveCloudInitialCourses === 'function') {
                    this._resolveCloudInitialCourses();
                    this._resolveCloudInitialCourses = null;
                }

                window.dispatchEvent(new CustomEvent('courses-updated'));
            };

            if (typeof fb.listenCourses === 'function') {
                fb.listenCourses((cloudCourses, meta = {}) => {
                    applyCloudCoursesPayload(cloudCourses, meta);
                });
            }

            if (typeof fb.listenSiteSettings === 'function') {
                fb.listenSiteSettings((cloudSettings) => {
                    if (cloudSettings && typeof cloudSettings === 'object') {
                        const prevExists = this._cloudSiteSettingsExists;
                        this._cloudSiteSettingsExists = true;
                        this._cloudSettingsSynced = true;
                        this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...cloudSettings };
                        try { localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings)); } catch (e) {}
                        if (isAdminCloud) {
                            this._sendServerRequest('/api/site-settings', 'PUT', this.siteSettings);
                        }
                        window.dispatchEvent(new CustomEvent('site-settings-updated'));
                        if (!prevExists && this._lastCloudCoursesPayload && !this._cloudCoursesSynced) {
                            applyCloudCoursesPayload(this._lastCloudCoursesPayload.list, this._lastCloudCoursesPayload.meta);
                        }
                    } else {
                        this._cloudSiteSettingsExists = false;
                        if (isAdminCloud) {
                            this._safeCloudCall(fb.saveSiteSettingsToCloud(this.siteSettings));
                        }
                    }
                });
            }

            const authUser = typeof fb.getCurrentAuthUser === 'function' ? fb.getCurrentAuthUser() : null;
            if (!authUser || !authUser.emailVerified) {
                if (typeof fb.detachProtectedListeners === 'function') {
                    fb.detachProtectedListeners();
                }
                return;
            }

            if (typeof fb.listenProgress === 'function') {
                fb.listenProgress((cloudProgress) => {
                    if (cloudProgress && typeof cloudProgress === 'object') {
                        const nextProgress = { ...this.progress };
                        Object.entries(cloudProgress).forEach(([k, val]) => {
                            if (k && val && typeof val === 'object') {
                                nextProgress[k] = this._mergeProgressRecord(nextProgress[k], val);
                            }
                        });
                        this.progress = nextProgress;
                        try { localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress)); } catch (e) {}
                        window.dispatchEvent(new CustomEvent('progress-updated'));
                    }
                });
            }

            if (typeof fb.listenStudents === 'function') {
                fb.listenStudents((cloudStudents) => {
                    if (!Array.isArray(cloudStudents)) return;
                    const validStudents = cloudStudents.filter(s => {
                        if (!s || typeof s !== 'object' || (!s.id && !s.sucCode && !s.email)) return false;
                        const sId = s.id ? String(s.id) : '';
                        const sSuc = s.sucCode ? String(s.sucCode).trim().toUpperCase() : '';
                        const sEmail = s.email ? String(s.email).trim().toLowerCase() : '';
                        return !(
                            (sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
                            (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
                            (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`))
                        );
                    });

                    if (isAdminCloud) {
                        this.students = validStudents;
                        try { localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students)); } catch (e) {}
                    } else if (validStudents.length > 0) {
                        const mergedMap = new Map();
                        this.getStudents().forEach(s => mergedMap.set(s.id || s.sucCode || s.email, s));
                        validStudents.forEach(s => mergedMap.set(s.id || s.sucCode || s.email, s));
                        this.students = Array.from(mergedMap.values());
                        try { localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students)); } catch (e) {}
                    }

                    // Auto-restore or refresh currentStudent on another device signed into the same Google account
                    if (!this.currentStudent && !isAdminCloud && validStudents.length > 0) {
                        const matchedUid = validStudents.find(s => s.uid === authUser.uid);
                        if (matchedUid) {
                            this.currentStudent = matchedUid;
                            try { localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(matchedUid)); } catch (e) {}
                        }
                    } else if (this.currentStudent) {
                        const updated = validStudents.find(s =>
                            s.id === this.currentStudent.id ||
                            (s.uid && this.currentStudent.uid && s.uid === this.currentStudent.uid) ||
                            (s.email && this.currentStudent.email && s.email.toLowerCase() === this.currentStudent.email.toLowerCase()) ||
                            (s.sucCode && this.currentStudent.sucCode && s.sucCode.toLowerCase() === this.currentStudent.sucCode.toLowerCase())
                        );
                        if (updated) {
                            this.currentStudent = updated;
                            try { localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updated)); } catch (e) {}
                        }
                    }
                    window.dispatchEvent(new CustomEvent('student-auth-changed'));
                });
            }

            if (typeof fb.listenRegistrations === 'function') {
                fb.listenRegistrations((cloudRegistrations) => {
                    if (!Array.isArray(cloudRegistrations)) return;
                    this._cloudRegistrationsSynced = true;
                    const validRegs = cloudRegistrations.filter(r => {
                        if (!r || typeof r !== 'object') return false;
                        const rId = r.id ? String(r.id) : '';
                        const sId = r.studentId ? String(r.studentId) : '';
                        const sSuc = r.sucCode ? String(r.sucCode).trim().toUpperCase() : '';
                        const sEmail = r.email ? String(r.email).trim().toLowerCase() : '';
                        if (rId && this.deletedRegistrationIds.has(rId)) return false;
                        if (
                            (sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
                            (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
                            (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`))
                        ) {
                            return false;
                        }
                        return true;
                    });
                    const mergedMap = new Map();
                    // Keep only still-pending optimistic registrations that haven't finished uploading yet
                    this.getCourseRegistrations().forEach(r => {
                        if (r && r.id && this._pendingRegistrationIds.has(r.id)) {
                            mergedMap.set(r.id, r);
                        }
                    });
                    validRegs.forEach(r => mergedMap.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r));
                    this.registrations = Array.from(mergedMap.values());
                    try { localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations)); } catch (e) {}
                    window.dispatchEvent(new CustomEvent('registrations-updated'));
                });
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('firebase-ready', attachListeners);
            window.addEventListener('firebase-auth-changed', attachListeners);
            if (window.UseasFirebase) attachListeners();
        }
    }

    async syncAllToCloud(options = {}) {
        if (typeof window === 'undefined' || !window.UseasFirebase) return false;
        const fb = window.UseasFirebase;
        const authUser = typeof fb.getCurrentAuthUser === 'function' ? fb.getCurrentAuthUser() : null;
        if (!authUser || !authUser.emailVerified) return false;

        const onlyDirtyWhenCloudInitialized = Boolean(options && options.onlyDirtyWhenCloudInitialized);
        const cloudInitialized = this._cloudHadCourses || this._cloudSiteSettingsExists;

        try {
            if (fb.isCurrentUserAdmin()) {
                const courses = this.getCourses();
                const coursesToPush = (typeof window !== 'undefined' && window.UseasSyncUtils && typeof window.UseasSyncUtils.filterCoursesForSync === 'function')
                    ? window.UseasSyncUtils.filterCoursesForSync({
                        courses,
                        deletedCourseIds: this.deletedCourseIds,
                        dirtyCourseIds: this.dirtyCourseIds,
                        onlyDirtyWhenCloudInitialized,
                        cloudInitialized
                    })
                    : (onlyDirtyWhenCloudInitialized && cloudInitialized
                        ? courses.filter(c => c && c.id && this.dirtyCourseIds.has(c.id))
                        : courses);

                let updatedThumbs = false;
                for (let i = 0; i < coursesToPush.length; i++) {
                    const c = coursesToPush[i];
                    if (c && c.thumbnail && (String(c.thumbnail).startsWith('/uploads/') || (String(c.thumbnail).startsWith('data:image/') && String(c.thumbnail).length > 185000))) {
                        const cloudThumb = await this.resolveImageForCloud(c.thumbnail);
                        if (cloudThumb && cloudThumb !== c.thumbnail) {
                            c.thumbnail = cloudThumb;
                            updatedThumbs = true;
                        }
                    }
                }
                if (updatedThumbs) {
                    this.courses = courses;
                    try { localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses)); } catch (e) {}
                }
                if (coursesToPush.length > 0) {
                    await fb.syncCoursesToCloud(coursesToPush);
                    coursesToPush.forEach(c => {
                        if (c && c.id) this._clearCourseDirty(c.id);
                    });
                }
                for (const delCourseId of this.deletedCourseIds) {
                    if (delCourseId) {
                        await this._safeCloudCall(fb.deleteCourseFromCloud(delCourseId));
                    }
                }
                if (!onlyDirtyWhenCloudInitialized || !this._cloudSiteSettingsExists) {
                    await this._safeCloudCall(fb.saveSiteSettingsToCloud(this.getSiteSettings()));
                }
                await this._safeCloudCall(fb.saveAdminProfileToCloud(this.getAdminProfile()));
                const allStudents = this.getStudents();
                for (const s of allStudents) {
                    if (s && s.id) {
                        await this._safeCloudCall(fb.saveStudentToCloud(s));
                    }
                }
            }
            const cur = this.getCurrentStudent();
            if (cur) {
                const enriched = { ...cur, uid: cur.uid || authUser.uid };
                await this._safeCloudCall(fb.saveStudentToCloud(enriched));
            }
            const regs = this.getCourseRegistrations().filter(r =>
                fb.isCurrentUserAdmin() || !r.uid || r.uid === authUser.uid || (cur && (r.studentId === cur.id || (cur.email && r.email === cur.email)))
            );
            for (const r of regs) {
                await this._safeCloudCall(fb.saveRegistrationToCloud({ ...r, uid: r.uid || authUser.uid }));
            }
            const progMap = this.getAllProgress();
            for (const [k, v] of Object.entries(progMap)) {
                if (k && v && typeof v === 'object' && (fb.isCurrentUserAdmin() || !cur || k.startsWith(`${cur.id}_`) || v.uid === authUser.uid)) {
                    await this._safeCloudCall(fb.saveProgressToCloud(k, v));
                }
            }
            return true;
        } catch (e) {
            console.warn('syncAllToCloud warning:', e);
            return false;
        }
    }

    // ==================== SITE SETTINGS METHODS ====================
    getSiteSettings() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.SITE_SETTINGS);
            if (saved) {
                this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(saved) };
            }
        } catch (e) {}
        return { ...DEFAULT_SITE_SETTINGS, ...(this.siteSettings || {}) };
    }

    updateSiteSettings(updates) {
        const current = this.getSiteSettings();
        this.siteSettings = {
            ...current,
            ...(updates && typeof updates === 'object' ? updates : {})
        };
        if (updates && updates.showAbhyasLogin !== undefined) {
            this.siteSettings.showAbhyasLogin = Boolean(updates.showAbhyasLogin);
        }
        if (updates && updates.showStudentSucField !== undefined) {
            this.siteSettings.showStudentSucField = Boolean(updates.showStudentSucField);
        }

        try {
            localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings));
        } catch (e) {}

        this._sendServerRequest('/api/site-settings', 'PUT', this.siteSettings);

        if (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.saveSiteSettingsToCloud === 'function') {
            this._lastCloudSyncPromise = (async () => {
                if (!this.isAdminCloudConnected()) {
                    return { ok: false, reason: 'not-admin-auth' };
                }
                try {
                    const ok = await window.UseasFirebase.saveSiteSettingsToCloud(this.siteSettings);
                    return ok ? { ok: true, reason: 'synced' } : { ok: false, reason: 'not-saved' };
                } catch (err) {
                    return { ok: false, reason: 'error', error: err && err.message ? err.message : 'Cloud error' };
                }
            })();
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('site-settings-updated'));
        }
        return this.siteSettings;
    }

    // ==================== ADMIN METHODS ====================
    getAdminProfile() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.ADMIN_PROFILE);
            if (saved) {
                this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...JSON.parse(saved) };
            }
        } catch (e) {}
        return { ...DEFAULT_ADMIN_PROFILE, ...(this.adminProfile || {}) };
    }

    verifyAdminLogin(identifier, password) {
        const profile = this.getAdminProfile();
        const normId = (identifier || '').trim().toLowerCase();
        const validEmail = (profile.email || DEFAULT_ADMIN_PROFILE.email).trim().toLowerCase();
        const validName = (profile.name || DEFAULT_ADMIN_PROFILE.name).trim().toLowerCase();
        const expectedPassword = (profile.password !== undefined && profile.password !== null && String(profile.password) !== '')
            ? String(profile.password)
            : DEFAULT_ADMIN_PROFILE.password;

        if (!normId || !password) {
            return { error: 'Please enter both Admin Email/Name and Password.' };
        }

        if ((normId === validEmail || normId === validName) && String(password) === expectedPassword) {
            this._adminAuthenticated = true;
            try {
                sessionStorage.setItem(STORAGE_KEYS.ADMIN_SESSION, 'true');
            } catch (e) {}
            return { success: true, profile };
        }
        return { error: 'Invalid Admin Email/Name or Password.' };
    }

    isAdminAuthenticated() {
        if (this._adminAuthenticated) return true;
        try {
            const authed = sessionStorage.getItem(STORAGE_KEYS.ADMIN_SESSION) === 'true';
            if (authed) this._adminAuthenticated = true;
            return authed;
        } catch (e) {
            return Boolean(this._adminAuthenticated);
        }
    }

    logoutAdmin() {
        this._adminAuthenticated = false;
        try {
            sessionStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
        } catch (e) {}
    }

    updateAdminProfile(updates) {
        const current = this.getAdminProfile();
        this.adminProfile = {
            ...current,
            email: (updates.email !== undefined && updates.email.trim() !== '') ? updates.email.trim() : current.email,
            name: (updates.name !== undefined && updates.name.trim() !== '') ? updates.name.trim() : current.name,
            password: (updates.password && updates.password.trim() !== '') ? updates.password : current.password,
            photo: updates.photo !== undefined ? updates.photo : current.photo
        };

        try {
            localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile));
        } catch (e) {}

        this._sendServerRequest('/api/admin-profile', 'PUT', this.adminProfile);

        if (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.saveAdminProfileToCloud === 'function') {
            this._safeCloudCall(window.UseasFirebase.saveAdminProfileToCloud(this.adminProfile));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('admin-profile-updated'));
        }
        return this.adminProfile;
    }

    // ==================== VIDEO SOURCE PARSERS ====================
    extractYoutubeId(urlOrId) {
        if (!urlOrId) return '';
        const trimmed = String(urlOrId).trim();
        if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
            return trimmed;
        }
        const match = trimmed.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\/?\?v=|watch\/?\?.+&v=))([a-zA-Z0-9_-]{11})/);
        if (match && match[1]) {
            return match[1];
        }
        return '';
    }

    extractVimeoId(urlOrId) {
        if (!urlOrId) return '';
        const trimmed = String(urlOrId).trim();
        const match = trimmed.match(/(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)([0-9]{6,12})/);
        return match && match[1] ? match[1] : '';
    }

    detectVideoSource(urlOrId) {
        if (!urlOrId) return '';
        const trimmed = String(urlOrId).trim();
        if (!trimmed) return '';
        if (this.extractYoutubeId(trimmed)) return 'youtube';
        if (this.extractVimeoId(trimmed)) return 'vimeo';
        if (/^(https?:\/\/|\/|\.\/|blob:|data:video\/)/i.test(trimmed)) {
            return 'direct';
        }
        return '';
    }

    parseVideoInput(urlOrId) {
        const trimmed = String(urlOrId || '').trim();
        const source = this.detectVideoSource(trimmed);
        if (!source) {
            return { source: '', videoUrl: '', videoId: '' };
        }
        if (source === 'youtube') {
            return {
                source: 'youtube',
                videoUrl: trimmed,
                videoId: this.extractYoutubeId(trimmed)
            };
        }
        if (source === 'vimeo') {
            return {
                source: 'vimeo',
                videoUrl: trimmed,
                videoId: this.extractVimeoId(trimmed)
            };
        }
        return {
            source: 'direct',
            videoUrl: trimmed,
            videoId: ''
        };
    }

    // ==================== COURSE METHODS ====================
    getCourses() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.COURSES);
            if (saved !== null) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    this.courses = parsed.filter(c => c && typeof c === 'object' && c.id);
                }
            }
        } catch (e) {}
        return (this.courses || []).filter(c => c && typeof c === 'object' && c.id);
    }

    getCourseById(courseId) {
        return this.getCourses().find(c => c.id === courseId) || null;
    }

    saveCourse(courseData) {
        const currentCourses = this.getCourses();
        const normalizedCourseData = { ...courseData };
        if (normalizedCourseData.thumbnail !== undefined) {
            normalizedCourseData.thumbnail = this.normalizeImageUrl(normalizedCourseData.thumbnail) || normalizedCourseData.thumbnail;
        }
        const existingIndex = currentCourses.findIndex(c => c && c.id === normalizedCourseData.id);
        const now = Date.now();
        
        let targetCourse;
        if (existingIndex >= 0) {
            const existingCourse = currentCourses[existingIndex];
            const resolvedIsTop = normalizedCourseData.isTop !== undefined ? Boolean(normalizedCourseData.isTop) : Boolean(existingCourse.isTop);
            const resolvedIsScrolling = normalizedCourseData.isScrolling !== undefined
                ? Boolean(normalizedCourseData.isScrolling)
                : (existingCourse.isScrolling !== undefined ? Boolean(existingCourse.isScrolling) : true);
            const resolvedIsPublished = normalizedCourseData.isPublished !== undefined
                ? Boolean(normalizedCourseData.isPublished)
                : (existingCourse.isPublished !== undefined ? Boolean(existingCourse.isPublished) : true);

            currentCourses[existingIndex] = {
                lessons: [],
                ...existingCourse,
                ...normalizedCourseData,
                isTop: resolvedIsTop,
                isScrolling: resolvedIsScrolling,
                isPublished: resolvedIsPublished,
                updatedAt: now
            };
            targetCourse = currentCourses[existingIndex];
        } else {
            targetCourse = {
                id: normalizedCourseData.id || ('course-' + now),
                lessons: [],
                ...normalizedCourseData,
                isTop: Boolean(normalizedCourseData.isTop),
                isScrolling: normalizedCourseData.isScrolling !== undefined ? Boolean(normalizedCourseData.isScrolling) : true,
                isPublished: normalizedCourseData.isPublished !== undefined ? Boolean(normalizedCourseData.isPublished) : true,
                updatedAt: now
            };
            currentCourses.unshift(targetCourse);
        }

        this.deletedCourseIds.delete(targetCourse.id);
        this.courses = currentCourses.filter(c => c && typeof c === 'object' && c.id);

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
        } catch (e) {
            console.error('LocalStorage saveCourse error:', e);
        }

        this._sendServerRequest('/api/courses', 'POST', { course: targetCourse });

        this._syncCourseToCloud(targetCourse);

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }
        return targetCourse;
    }

    updateCourseDisplayFlags(courseId, updates) {
        const existing = this.getCourseById(courseId);
        if (!existing || !updates || typeof updates !== 'object') return null;

        return this.saveCourse({
            id: existing.id,
            isTop: updates.isTop !== undefined ? Boolean(updates.isTop) : Boolean(existing.isTop),
            isScrolling: updates.isScrolling !== undefined
                ? Boolean(updates.isScrolling)
                : (existing.isScrolling !== undefined ? Boolean(existing.isScrolling) : true),
            isPublished: updates.isPublished !== undefined
                ? Boolean(updates.isPublished)
                : (existing.isPublished !== undefined ? Boolean(existing.isPublished) : true)
        });
    }

    deleteCourse(courseId) {
        this.deletedCourseIds.add(courseId);
        this._clearCourseDirty(courseId);
        this.courses = this.getCourses().filter(c => c && c.id !== courseId);
        
        if (this.progress[courseId]) {
            delete this.progress[courseId];
        }

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/courses/${encodeURIComponent(courseId)}`, 'DELETE');

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._lastCloudSyncPromise = (async () => {
                if (!this.isAdminCloudConnected()) {
                    return { ok: false, reason: 'not-admin-auth' };
                }
                try {
                    const ok = await window.UseasFirebase.deleteCourseFromCloud(courseId);
                    return ok ? { ok: true, reason: 'synced' } : { ok: false, reason: 'not-saved' };
                } catch (err) {
                    return { ok: false, reason: 'error', error: err && err.message ? err.message : 'Cloud delete failed' };
                }
            })();
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }
    }

    saveLesson(courseId, lessonData) {
        const currentCourses = this.getCourses();
        const course = currentCourses.find(c => c.id === courseId);
        if (!course) return false;

        if (!course.lessons) course.lessons = [];

        const type = lessonData.type || 'video';
        const parsedVideo = type === 'video'
            ? this.parseVideoInput(lessonData.videoUrl || lessonData.videoId)
            : { source: '', videoUrl: '', videoId: '' };

        const lessonPayload = {
            id: lessonData.id || ('les-' + Date.now()),
            type: type,
            title: lessonData.title || 'Untitled Lesson',
            videoSource: type === 'video' ? (lessonData.videoSource || parsedVideo.source || 'youtube') : '',
            videoUrl: type === 'video' ? (lessonData.videoUrl || parsedVideo.videoUrl || '') : '',
            videoId: type === 'video' ? (parsedVideo.videoId || lessonData.videoId || '') : '',
            duration: lessonData.duration || '10 mins',
            description: lessonData.description || '',
            textContent: lessonData.textContent || '',
            examData: lessonData.examData || null
        };

        const existingIdx = course.lessons.findIndex(l => l && l.id === lessonPayload.id);
        if (existingIdx >= 0) {
            course.lessons[existingIdx] = lessonPayload;
        } else {
            course.lessons.push(lessonPayload);
        }

        course.updatedAt = Date.now();
        this.courses = currentCourses;

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
        } catch (e) {
            console.warn('LocalStorage saveLesson quota warning:', e);
        }

        this._sendServerRequest('/api/courses', 'POST', { course });

        this._syncCourseToCloud(course);

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }
        return lessonPayload;
    }

    saveLessonsBulk(courseId, rawItems = []) {
        const currentCourses = this.getCourses();
        const course = currentCourses.find(c => c.id === courseId);
        if (!course || !Array.isArray(rawItems) || rawItems.length === 0) {
            return { addedCount: 0, skippedCount: 0, storageWarning: false };
        }

        if (!Array.isArray(course.lessons)) course.lessons = [];
        const baseCount = course.lessons.length;
        const baseStamp = Date.now();
        let addedCount = 0;
        let skippedCount = 0;
        const newLessons = [];

        for (let i = 0; i < rawItems.length; i++) {
            const item = rawItems[i];
            if (!item) {
                skippedCount++;
                continue;
            }
            const rawUrl = typeof item === 'string' ? item : (item.videoUrl || item.videoId || '');
            const parsedVideo = this.parseVideoInput(rawUrl);
            if (!parsedVideo || !parsedVideo.source) {
                skippedCount++;
                continue;
            }

            const stepNum = baseCount + addedCount + 1;
            const title = (typeof item === 'object' && item.title && item.title.trim())
                ? item.title.trim()
                : `${stepNum}. ${(item.titlePrefix || 'Video Lesson').trim()} ${stepNum}`;

            newLessons.push({
                id: `les-${baseStamp}-${i}`,
                type: 'video',
                title,
                videoSource: parsedVideo.source,
                videoUrl: parsedVideo.videoUrl,
                videoId: parsedVideo.videoId,
                duration: (typeof item === 'object' && item.duration) ? item.duration : '10 mins',
                description: (typeof item === 'object' && item.description) ? item.description : '',
                textContent: '',
                examData: null
            });
            addedCount++;
        }

        if (addedCount === 0) {
            return { addedCount: 0, skippedCount, storageWarning: false };
        }

        course.lessons = course.lessons.concat(newLessons);
        course.updatedAt = Date.now();
        this.courses = currentCourses;

        let storageWarning = false;
        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
        } catch (e) {
            storageWarning = true;
            console.warn('LocalStorage quota reached while saving bulk lessons; full list kept in active memory.', e);
        }

        this._sendServerRequest('/api/courses', 'POST', { course });

        this._syncCourseToCloud(course);

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }

        return { addedCount, skippedCount, storageWarning, totalLessons: course.lessons.length };
    }

    deleteLesson(courseId, lessonId) {
        const currentCourses = this.getCourses();
        const course = currentCourses.find(c => c.id === courseId);
        if (!course) return false;

        course.lessons = (course.lessons || []).filter(l => l && l.id !== lessonId);
        course.updatedAt = Date.now();
        this.courses = currentCourses;

        this.toggleLessonComplete(courseId, lessonId, false);

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
        } catch (e) {}

        this._sendServerRequest('/api/courses', 'POST', { course });

        this._syncCourseToCloud(course);

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }
        return true;
    }

    // ==================== PROGRESS METHODS ====================
    getProgressKey(courseId) {
        const student = this.getCurrentStudent();
        if (student && student.id) {
            return `${student.id}_${courseId}`;
        }
        return courseId;
    }

    _getCourseProgressRecord(courseId) {
        if (!courseId) return null;
        const key = this.getProgressKey(courseId);
        if (this.progress[key]) return this.progress[key];
        const student = this.getCurrentStudent();
        const studentUid = student && student.uid ? student.uid : '';
        const studentId = student && student.id ? student.id : '';
        const allEntries = Object.values(this.progress || {});
        const matched = allEntries.find(p =>
            p && typeof p === 'object' && p.courseId === courseId && (
                (studentUid && p.uid === studentUid) ||
                (studentId && p.id && p.id.startsWith(`${studentId}_`))
            )
        );
        return matched || this.progress[courseId] || null;
    }

    saveExamResult(courseId, lessonId, scoreData) {
        const key = this.getProgressKey(courseId);
        if (!this.progress[key]) {
            this.progress[key] = { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, examResults: {} };
        }
        this.progress[key].courseId = courseId;
        this.progress[key].updatedAt = Date.now();
        if (!this.progress[key].examResults) {
            this.progress[key].examResults = {};
        }

        this.progress[key].examResults[lessonId] = {
            score: scoreData.score || 0,
            totalQuestions: scoreData.totalQuestions || 0,
            percentage: scoreData.percentage || 0,
            passed: scoreData.passed || false,
            compilerLanguage: scoreData.compilerLanguage || '',
            codingNotes: scoreData.codingNotes || '',
            attemptedAt: Date.now()
        };

        if (scoreData.passed) {
            if (!this.progress[key].completedLessons.includes(lessonId)) {
                this.progress[key].completedLessons.push(lessonId);
            }
        }

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }

        return this.progress[key].examResults[lessonId];
    }

    getExamResult(courseId, lessonId) {
        const courseProgress = this._getCourseProgressRecord(courseId);
        if (courseProgress && courseProgress.examResults && courseProgress.examResults[lessonId]) {
            return courseProgress.examResults[lessonId];
        }
        return null;
    }

    getAllProgress() {
        return this.progress || {};
    }

    getCourseProgress(courseId) {
        const courseProgress = this._getCourseProgressRecord(courseId) || { completedLessons: [], lastWatchedLessonId: null, timestamps: {} };
        const course = this.getCourseById(courseId);
        
        if (!course || !course.lessons || course.lessons.length === 0) {
            return {
                completedCount: 0,
                totalLessons: 0,
                percentage: 0,
                completedLessons: [],
                lastWatchedLessonId: null,
                timestamps: courseProgress.timestamps || {}
            };
        }

        const totalLessons = course.lessons.length;
        const lessonIdSet = new Set(course.lessons.map(l => l.id));
        const validCompleted = (courseProgress.completedLessons || []).filter(id => lessonIdSet.has(id));
        const completedCount = validCompleted.length;
        const percentage = Math.round((completedCount / totalLessons) * 100);

        return {
            completedCount,
            totalLessons,
            percentage,
            completedLessons: validCompleted,
            lastWatchedLessonId: courseProgress.lastWatchedLessonId || (course.lessons[0] ? course.lessons[0].id : null),
            timestamps: courseProgress.timestamps || {}
        };
    }

    toggleLessonComplete(courseId, lessonId, forceState = null) {
        const key = this.getProgressKey(courseId);
        if (!this.progress[key]) {
            this.progress[key] = { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {} };
        }
        this.progress[key].courseId = courseId;

        let completed = this.progress[key].completedLessons || [];
        const isAlreadyComplete = completed.includes(lessonId);

        let newState = forceState !== null ? forceState : !isAlreadyComplete;

        if (newState && !isAlreadyComplete) {
            completed.push(lessonId);
        } else if (!newState && isAlreadyComplete) {
            completed = completed.filter(id => id !== lessonId);
        }

        this.progress[key].completedLessons = completed;
        this.progress[key].lastWatchedLessonId = lessonId;
        this.progress[key].updatedAt = Date.now();

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }

        return this.getCourseProgress(courseId);
    }

    setLastWatched(courseId, lessonId) {
        const key = this.getProgressKey(courseId);
        if (!this.progress[key]) {
            this.progress[key] = { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {} };
        } else {
            this.progress[key].courseId = courseId;
            this.progress[key].lastWatchedLessonId = lessonId;
        }
        this.progress[key].updatedAt = Date.now();

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId));
        }
    }

    saveLessonTimestamp(courseId, lessonId, timeInSeconds) {
        if (!courseId || !lessonId || isNaN(timeInSeconds) || timeInSeconds < 0) return;
        const key = this.getProgressKey(courseId);

        if (!this.progress[key]) {
            this.progress[key] = { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {} };
        }
        this.progress[key].courseId = courseId;
        if (!this.progress[key].timestamps) {
            this.progress[key].timestamps = {};
        }

        const existing = this.progress[key].timestamps[lessonId] || 0;
        const floorTime = Math.floor(timeInSeconds);

        if (Math.abs(existing - floorTime) < 2) return;

        this.progress[key].timestamps[lessonId] = floorTime;
        this.progress[key].lastWatchedLessonId = lessonId;
        this.progress[key].updatedAt = Date.now();

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId));
        }
    }

    getLessonTimestamp(courseId, lessonId) {
        if (!courseId || !lessonId) return 0;
        const courseProgress = this._getCourseProgressRecord(courseId);
        if (courseProgress && courseProgress.timestamps && courseProgress.timestamps[lessonId]) {
            return courseProgress.timestamps[lessonId] || 0;
        }
        return 0;
    }

    saveLessonNotes(courseId, lessonId, notesText) {
        if (!courseId || !lessonId) return;
        const key = this.getProgressKey(courseId);

        if (!this.progress[key]) {
            this.progress[key] = { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {} };
        }
        this.progress[key].courseId = courseId;
        if (!this.progress[key].notes) {
            this.progress[key].notes = {};
        }

        this.progress[key].notes[lessonId] = typeof notesText === 'string' ? notesText : '';
        this.progress[key].updatedAt = Date.now();

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId));
        }
    }

    getLessonNotes(courseId, lessonId) {
        if (!courseId || !lessonId) return '';
        const courseProgress = this._getCourseProgressRecord(courseId);
        if (courseProgress && courseProgress.notes && typeof courseProgress.notes[lessonId] === 'string') {
            return courseProgress.notes[lessonId];
        }
        return '';
    }

    // ==================== STUDENT AUTH METHODS ====================
    getStudents() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.STUDENTS);
            if (saved) this.students = JSON.parse(saved);
        } catch (e) {}
        return this.students || [];
    }

    getCurrentStudent() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_STUDENT);
            if (saved) this.currentStudent = JSON.parse(saved);
        } catch (e) {}
        return this.currentStudent;
    }

    registerStudent({ fullName, sucCode, email, password }) {
        const allStudents = this.getStudents();
        const normSuc = (sucCode || '').trim().toLowerCase();
        const normEmail = (email || '').trim().toLowerCase();

        if (normSuc) {
            const sucExists = allStudents.some(s => s.sucCode && s.sucCode.toLowerCase() === normSuc);
            if (sucExists) {
                return { error: 'This Student SUC Code is already registered. Please log in.' };
            }
        }
        const emailExists = allStudents.some(s => s.email && s.email.toLowerCase() === normEmail);
        if (emailExists) {
            return { error: 'This Student Email is already registered. Please log in.' };
        }

        const authUser = (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function')
            ? window.UseasFirebase.getCurrentAuthUser()
            : null;

        const newStudent = {
            id: 'std-' + Date.now(),
            ...(authUser && authUser.uid ? { uid: authUser.uid } : {}),
            fullName: fullName.trim(),
            sucCode: normSuc ? normSuc.toUpperCase() : '',
            email: normEmail,
            password: password,
            createdAt: Date.now()
        };

        allStudents.push(newStudent);
        this.students = allStudents;
        this.currentStudent = newStudent;

        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
            localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(newStudent));
        } catch (e) {}

        this._sendServerRequest('/api/students', 'POST', { student: newStudent });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.saveStudentToCloud(newStudent));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: newStudent };
    }

    async loginWithGoogleStudent() {
        if (typeof window === 'undefined' || !window.UseasFirebase || typeof window.UseasFirebase.signInWithGoogle !== 'function') {
            return { error: 'Google Cloud authentication is not available right now.' };
        }
        try {
            const prevLocalStudent = this.getCurrentStudent();
            const authUser = await window.UseasFirebase.signInWithGoogle();
            if (!authUser || !authUser.uid) {
                return { error: 'Google sign-in was cancelled.' };
            }
            const normEmail = String(authUser.email || '').trim().toLowerCase();
            // Always look up existing Firestore profile first so Device B doesn't overwrite Device A's saved fields
            let cloudProfile = null;
            if (typeof window.UseasFirebase.getStudentByUidFromCloud === 'function') {
                try {
                    cloudProfile = await window.UseasFirebase.getStudentByUidFromCloud(authUser.uid, normEmail);
                } catch (e) {}
            }

            const allStudents = this.getStudents();
            let localMatch = allStudents.find(s =>
                (s.uid && s.uid === authUser.uid) ||
                (prevLocalStudent && !prevLocalStudent.uid && s.id === prevLocalStudent.id) ||
                (normEmail && s.email && s.email.toLowerCase() === normEmail)
            );
            if (!localMatch && prevLocalStudent && !prevLocalStudent.uid) {
                localMatch = prevLocalStudent;
            }

            let found;
            if (cloudProfile) {
                found = {
                    ...(localMatch || {}),
                    ...cloudProfile,
                    id: cloudProfile.id || (localMatch && localMatch.id) || `std-g-${authUser.uid.slice(0, 16)}`,
                    uid: authUser.uid,
                    fullName: cloudProfile.fullName || (localMatch && localMatch.fullName) || authUser.displayName || 'Student',
                    email: cloudProfile.email || normEmail || (localMatch && localMatch.email) || '',
                    sucCode: cloudProfile.sucCode || (localMatch && localMatch.sucCode) || '',
                    collegeName: cloudProfile.collegeName || (localMatch && localMatch.collegeName) || '',
                    presentStudy: cloudProfile.presentStudy || (localMatch && localMatch.presentStudy) || '',
                    group: cloudProfile.group || (localMatch && localMatch.group) || ''
                };
            } else if (localMatch) {
                found = {
                    ...localMatch,
                    uid: authUser.uid,
                    fullName: localMatch.fullName || authUser.displayName || (normEmail ? normEmail.split('@')[0] : 'Student'),
                    email: normEmail || localMatch.email || ''
                };
            } else {
                found = {
                    id: `std-g-${authUser.uid.slice(0, 16)}`,
                    uid: authUser.uid,
                    fullName: authUser.displayName || (normEmail ? normEmail.split('@')[0] : 'Student'),
                    sucCode: '',
                    email: normEmail,
                    createdAt: Date.now()
                };
            }

            // Migrate any pre-Google local registrations/progress onto the linked student record
            if (prevLocalStudent && prevLocalStudent.id && prevLocalStudent.id !== found.id) {
                const oldPrefix = `${prevLocalStudent.id}_`;
                const nextProgress = { ...this.progress };
                Object.entries(this.progress || {}).forEach(([k, val]) => {
                    if (k.startsWith(oldPrefix) && val && typeof val === 'object') {
                        const courseId = val.courseId || k.slice(oldPrefix.length);
                        const newKey = `${found.id}_${courseId}`;
                        nextProgress[newKey] = this._mergeProgressRecord(nextProgress[newKey], {
                            ...val,
                            id: newKey,
                            uid: authUser.uid,
                            courseId
                        });
                    }
                });
                this.progress = nextProgress;
                try { localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress)); } catch (e) {}

                this.registrations = this.getCourseRegistrations().map(r => {
                    if (r && r.studentId === prevLocalStudent.id) {
                        return { ...r, studentId: found.id, uid: r.uid || authUser.uid };
                    }
                    return r;
                });
                try { localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations)); } catch (e) {}
            }

            const existingIdx = allStudents.findIndex(s => s && (s.id === found.id || (s.uid && s.uid === authUser.uid)));
            if (existingIdx >= 0) {
                allStudents[existingIdx] = found;
            } else {
                allStudents.push(found);
            }

            this.students = allStudents;
            this.currentStudent = found;
            try {
                localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
                localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(found));
            } catch (e) {}

            this._sendServerRequest('/api/students', 'POST', { student: found });
            await window.UseasFirebase.saveStudentToCloud(found);
            await this.syncAllToCloud();

            window.dispatchEvent(new CustomEvent('student-auth-changed'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('progress-updated'));
            return { success: true, student: found, authUser };
        } catch (err) {
            return { error: (err && err.message) ? err.message : 'Google sign-in failed.' };
        }
    }

    loginStudent(identifier, password) {
        const allStudents = this.getStudents();
        const normId = (identifier || '').trim().toLowerCase();

        const found = allStudents.find(s => 
            (s.email && s.email.trim().toLowerCase() === normId) ||
            (s.fullName && s.fullName.trim().toLowerCase() === normId) ||
            (s.sucCode && s.sucCode.trim().toLowerCase() === normId)
        );

        if (!found) {
            return { error: 'No student account found with this Email or Student Name.' };
        }

        if (found.password !== password) {
            return { error: 'Incorrect password. Please check and try again.' };
        }

        this.currentStudent = found;

        try {
            localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(found));
        } catch (e) {}

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: found };
    }

    loginOrRegisterAbhyasStudent({ name, email, group, sucCode, password }) {
        const allStudents = this.getStudents();
        const normSuc = (sucCode || '').trim().toUpperCase();
        const normEmail = (email || '').trim().toLowerCase();
        const authUser = (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function')
            ? window.UseasFirebase.getCurrentAuthUser()
            : null;

        let found = allStudents.find(s => 
            (s.sucCode && s.sucCode.toUpperCase() === normSuc) || 
            (s.email && s.email.toLowerCase() === normEmail)
        );

        if (!found) {
            found = {
                id: 'std-abhyas-' + Date.now(),
                ...(authUser && authUser.uid ? { uid: authUser.uid } : {}),
                fullName: name || 'Abhyas Student',
                sucCode: normSuc,
                email: normEmail,
                group: group || '',
                presentStudy: group || '',
                isAbhyas: true,
                createdAt: Date.now()
            };
            if (password) found.password = password;
            allStudents.push(found);
        } else {
            if (authUser && authUser.uid && !found.uid) found.uid = authUser.uid;
            found.fullName = name || found.fullName;
            found.email = normEmail || found.email;
            found.group = group || found.group;
            found.presentStudy = group || found.presentStudy || found.group || '';
            found.sucCode = normSuc || found.sucCode;
            found.isAbhyas = true;
            if (password) found.password = password;
        }

        this.students = allStudents;
        this.currentStudent = found;
        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
            localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(found));
        } catch (e) {}

        this._sendServerRequest('/api/students', 'POST', { student: found });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.saveStudentToCloud(found));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: found };
    }

    upsertStudentFromAdminLookup({ name, email, group, sucCode }) {
        const allStudents = this.getStudents();
        const normSuc = (sucCode || '').trim().toUpperCase();
        const normEmail = (email || '').trim().toLowerCase();

        let found = allStudents.find(s =>
            (normSuc && s.sucCode && s.sucCode.toUpperCase() === normSuc) ||
            (normEmail && s.email && s.email.toLowerCase() === normEmail)
        );

        if (!found) {
            found = {
                id: 'std-abhyas-' + Date.now(),
                uid: '',
                fullName: name || 'Abhyas Student',
                sucCode: normSuc,
                email: normEmail,
                group: group || '',
                presentStudy: group || '',
                isAbhyas: true,
                createdAt: Date.now()
            };
            allStudents.push(found);
        } else {
            found.fullName = name || found.fullName;
            found.email = normEmail || found.email;
            found.group = group || found.group;
            found.presentStudy = group || found.presentStudy || found.group || '';
            found.sucCode = normSuc || found.sucCode;
            found.isAbhyas = true;
        }

        this.students = allStudents;
        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
        } catch (e) {}

        this._sendServerRequest('/api/students', 'POST', { student: found });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.saveStudentToCloud(found));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
        return found;
    }

    getStudentBySucOrEmail(sucCode, email) {
        const allStudents = this.getStudents();
        const normSuc = (sucCode || '').trim().toUpperCase();
        const normEmail = (email || '').trim().toLowerCase();

        return allStudents.find(s => 
            (s.sucCode && s.sucCode.toUpperCase() === normSuc) || 
            (s.email && s.email.toLowerCase() === normEmail)
        ) || null;
    }

    logoutStudent() {
        this.currentStudent = null;
        try {
            localStorage.removeItem(STORAGE_KEYS.CURRENT_STUDENT);
        } catch (e) {}

        if (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.signOutGoogle === 'function') {
            try { window.UseasFirebase.signOutGoogle(); } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
    }

    changeStudentPassword({ studentId = '', identifier = '', currentPassword = '', newPassword = '' } = {}) {
        const nextPw = String(newPassword || '');
        if (nextPw.length < 4) {
            return { error: 'New password must be at least 4 characters long.' };
        }

        const allStudents = this.getStudents();
        const normId = String(studentId || '').trim();
        const normIdent = String(identifier || '').trim().toLowerCase();

        let targetIdx = -1;
        if (normId) {
            targetIdx = allStudents.findIndex(s => s && s.id === normId);
        }
        if (targetIdx < 0 && normIdent) {
            targetIdx = allStudents.findIndex(s => s && (
                (s.email && s.email.trim().toLowerCase() === normIdent) ||
                (s.fullName && s.fullName.trim().toLowerCase() === normIdent) ||
                (s.sucCode && s.sucCode.trim().toLowerCase() === normIdent)
            ));
        }

        // Also check active currentStudent if not yet persisted inside this.students array
        const activeStudent = this.getCurrentStudent();
        if (targetIdx < 0 && activeStudent && (!normId || activeStudent.id === normId)) {
            allStudents.push({ ...activeStudent });
            targetIdx = allStudents.length - 1;
        }

        if (targetIdx < 0) {
            return { error: 'Student account not found. Please check your Email, Name, or SUC Code.' };
        }

        const target = allStudents[targetIdx];
        const existingPw = (target.password !== undefined && target.password !== null) ? String(target.password) : '';

        if (existingPw !== '') {
            if (!currentPassword) {
                return { error: 'Please enter your current password.' };
            }
            if (String(currentPassword) !== existingPw) {
                return { error: 'Current password is incorrect. Please try again.' };
            }
            if (nextPw === existingPw) {
                return { error: 'New password must be different from your current password.' };
            }
        }

        const updatedStudent = {
            ...target,
            password: nextPw,
            passwordUpdatedAt: Date.now()
        };

        allStudents[targetIdx] = updatedStudent;
        this.students = allStudents;

        if (activeStudent && (
            activeStudent.id === updatedStudent.id ||
            (updatedStudent.email && activeStudent.email && activeStudent.email.toLowerCase() === updatedStudent.email.toLowerCase()) ||
            (updatedStudent.sucCode && activeStudent.sucCode && activeStudent.sucCode.toUpperCase() === updatedStudent.sucCode.toUpperCase())
        )) {
            this.currentStudent = updatedStudent;
            try {
                localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updatedStudent));
            } catch (e) {}
        }

        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
        } catch (e) {}

        this._sendServerRequest('/api/students', 'POST', { student: updatedStudent });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            if (typeof window.UseasFirebase.saveStudentToCloud === 'function') {
                this._safeCloudCall(window.UseasFirebase.saveStudentToCloud(updatedStudent));
            }
            if (typeof window.UseasFirebase.syncStudentsToCloud === 'function') {
                this._safeCloudCall(window.UseasFirebase.syncStudentsToCloud(this.students));
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: updatedStudent };
    }

    deleteStudentAccount({ studentId = '', registrationId = '', sucCode = '', email = '' } = {}) {
        const normId = String(studentId || '').trim();
        const normRegId = String(registrationId || '').trim();
        const normSuc = String(sucCode || '').trim().toUpperCase();
        const normEmail = String(email || '').trim().toLowerCase();

        if (!normId && !normRegId && !normSuc && !normEmail) return false;

        if (normId) this.deletedStudentKeys.add(`id:${normId}`);
        if (normSuc && normSuc !== 'N/A') this.deletedStudentKeys.add(`suc:${normSuc}`);
        if (normEmail && normEmail !== 'n/a') this.deletedStudentKeys.add(`email:${normEmail}`);
        if (normRegId) this.deletedRegistrationIds.add(normRegId);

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

        this.students = this.getStudents().filter(s => !matchesTarget(s));
        this.registrations = this.getCourseRegistrations().filter(r => {
            if (!r) return false;
            if (normRegId && r.id === normRegId) return false;
            return !matchesTarget(r);
        });

        const current = this.getCurrentStudent();
        if (current && matchesTarget(current)) {
            this.currentStudent = null;
            try {
                localStorage.removeItem(STORAGE_KEYS.CURRENT_STUDENT);
            } catch (e) {}
        }

        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
        } catch (e) {}

        this._sendServerRequest('/api/students/delete', 'POST', {
            studentId: normId,
            registrationId: normRegId,
            sucCode: normSuc,
            email: normEmail
        });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            if (normId && typeof window.UseasFirebase.deleteStudentFromCloud === 'function') {
                this._safeCloudCall(window.UseasFirebase.deleteStudentFromCloud(normId));
            }
            if (normRegId && typeof window.UseasFirebase.deleteRegistrationFromCloud === 'function') {
                this._safeCloudCall(window.UseasFirebase.deleteRegistrationFromCloud(normRegId));
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return true;
    }

    updateStudentAccount(match = {}, updates = {}) {
        const origId = String(match.studentId || '').trim();
        const origSuc = String(match.sucCode || '').trim().toUpperCase();
        const origEmail = String(match.email || '').trim().toLowerCase();

        const newFullName = updates.fullName !== undefined ? String(updates.fullName).trim() : undefined;
        const newSucCode = updates.sucCode !== undefined ? String(updates.sucCode).trim().toUpperCase() : undefined;
        const newEmail = updates.email !== undefined ? String(updates.email).trim().toLowerCase() : undefined;
        const newCollegeName = updates.collegeName !== undefined ? String(updates.collegeName).trim() : undefined;
        const newPresentStudy = updates.presentStudy !== undefined ? String(updates.presentStudy).trim() : undefined;
        const newPassword = updates.password ? String(updates.password) : undefined;

        const matchesTarget = (rec) => {
            if (!rec || typeof rec !== 'object') return false;
            const recId = rec.id ? String(rec.id).trim() : '';
            const recStudentId = rec.studentId ? String(rec.studentId).trim() : '';
            const recSuc = rec.sucCode ? String(rec.sucCode).trim().toUpperCase() : '';
            const recEmail = rec.email ? String(rec.email).trim().toLowerCase() : '';
            return (
                (origId && (recId === origId || recStudentId === origId)) ||
                (origSuc && origSuc !== 'N/A' && recSuc === origSuc) ||
                (origEmail && origEmail !== 'n/a' && recEmail === origEmail)
            );
        };

        let updatedStudentRef = null;
        const allStudents = this.getStudents();
        let foundInStudents = false;

        this.students = allStudents.map(st => {
            if (!matchesTarget(st)) return st;
            foundInStudents = true;
            const next = {
                ...st,
                ...(newFullName !== undefined && newFullName !== '' ? { fullName: newFullName } : {}),
                ...(newSucCode !== undefined ? { sucCode: newSucCode } : {}),
                ...(newEmail !== undefined ? { email: newEmail } : {}),
                ...(newCollegeName !== undefined ? { collegeName: newCollegeName } : {}),
                ...(newPresentStudy !== undefined ? { presentStudy: newPresentStudy, group: newPresentStudy } : {}),
                ...(newPassword ? { password: newPassword } : {})
            };
            updatedStudentRef = next;
            return next;
        });

        if (!foundInStudents && (newFullName || newEmail || newSucCode)) {
            const created = {
                id: origId || ('std-' + Date.now()),
                fullName: newFullName || 'Student',
                sucCode: newSucCode || (origSuc !== 'N/A' ? origSuc : ''),
                email: newEmail || (origEmail !== 'n/a' ? origEmail : ''),
                collegeName: newCollegeName || '',
                presentStudy: newPresentStudy || '',
                group: newPresentStudy || '',
                password: newPassword || '',
                createdAt: Date.now()
            };
            this.students.push(created);
            updatedStudentRef = created;
        }

        this.registrations = this.getCourseRegistrations().map(reg => {
            if (!matchesTarget(reg)) return reg;
            return {
                ...reg,
                ...(updatedStudentRef && updatedStudentRef.id ? { studentId: updatedStudentRef.id } : {}),
                ...(newFullName !== undefined && newFullName !== '' ? { fullName: newFullName } : {}),
                ...(newSucCode !== undefined ? { sucCode: newSucCode } : {}),
                ...(newEmail !== undefined ? { email: newEmail } : {}),
                ...(newCollegeName !== undefined ? { collegeName: newCollegeName } : {}),
                ...(newPresentStudy !== undefined ? { presentStudy: newPresentStudy } : {})
            };
        });

        const current = this.getCurrentStudent();
        if (current && matchesTarget(current) && updatedStudentRef) {
            this.currentStudent = updatedStudentRef;
            try {
                localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updatedStudentRef));
            } catch (e) {}
        }

        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
        } catch (e) {}

        this._sendServerRequest('/api/students/sync', 'PUT', { students: this.students });
        this._sendServerRequest('/api/registrations/sync', 'PUT', { registrations: this.registrations });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._safeCloudCall(window.UseasFirebase.syncStudentsToCloud(this.students));
            this._safeCloudCall(window.UseasFirebase.syncRegistrationsToCloud(this.registrations));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: updatedStudentRef };
    }

    removeCourseRegistration(registrationId, courseId = '', match = {}) {
        const normRegId = String(registrationId || '').trim();
        const normCourseId = String(courseId || '').trim();
        const normSuc = String(match.sucCode || '').trim().toUpperCase();
        const normEmail = String(match.email || '').trim().toLowerCase();
        const normStudentId = String(match.studentId || '').trim();

        if (normRegId) this.deletedRegistrationIds.add(normRegId);

        this.registrations = this.getCourseRegistrations().filter(r => {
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

        try {
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
        } catch (e) {}

        this._sendServerRequest('/api/registrations/remove', 'POST', {
            registrationId: normRegId,
            courseId: normCourseId,
            studentId: normStudentId,
            sucCode: normSuc,
            email: normEmail
        });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            if (normRegId && typeof window.UseasFirebase.deleteRegistrationFromCloud === 'function') {
                this._safeCloudCall(window.UseasFirebase.deleteRegistrationFromCloud(normRegId));
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
        return true;
    }

    // ==================== COURSE REGISTRATION METHODS ====================
    getCourseRegistrations() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
            if (saved) this.registrations = JSON.parse(saved);
        } catch (e) {}
        return this.registrations || [];
    }

    isStudentRegisteredForCourse(courseId, student) {
        if (!student || !courseId) return false;
        const regs = this.getCourseRegistrations();
        const normUid = (student.uid || '').trim();
        const normId = (student.id || '').trim();
        const normSuc = (student.sucCode || '').trim().toLowerCase();
        const normEmail = (student.email || '').trim().toLowerCase();
        return regs.some(r =>
            r && r.courseId === courseId && (
                (normUid && r.uid && r.uid === normUid) ||
                (normId && r.studentId && r.studentId === normId) ||
                (normSuc && r.sucCode && r.sucCode.trim().toLowerCase() === normSuc) ||
                (normEmail && r.email && r.email.trim().toLowerCase() === normEmail)
            )
        );
    }

    registerCourse(regData) {
        const allRegs = this.getCourseRegistrations();
        const authUser = (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function')
            ? window.UseasFirebase.getCurrentAuthUser()
            : null;
        const newReg = {
            id: 'reg-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            ...(authUser && authUser.uid ? { uid: authUser.uid } : {}),
            courseId: regData.courseId,
            courseTitle: regData.courseTitle || '',
            studentId: regData.studentId || '',
            fullName: (regData.fullName || '').trim(),
            sucCode: (regData.sucCode || '').trim().toUpperCase(),
            collegeName: (regData.collegeName || '').trim(),
            email: (regData.email || '').trim().toLowerCase(),
            presentStudy: (regData.presentStudy || '').trim(),
            registeredAt: Date.now()
        };

        const existingIdx = allRegs.findIndex(r => r.courseId === newReg.courseId && (
            (newReg.sucCode && r.sucCode && r.sucCode.toUpperCase() === newReg.sucCode) ||
            (newReg.email && r.email && r.email.toLowerCase() === newReg.email) ||
            (newReg.studentId && r.studentId === newReg.studentId)
        ));

        if (existingIdx >= 0) {
            newReg.id = allRegs[existingIdx].id || newReg.id;
            allRegs[existingIdx] = newReg;
        } else {
            allRegs.push(newReg);
        }

        this.registrations = allRegs;

        try {
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
        } catch (e) {}

        this._sendServerRequest('/api/registrations', 'POST', { registration: newReg });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._pendingRegistrationIds.add(newReg.id);
            Promise.resolve(window.UseasFirebase.saveRegistrationToCloud(newReg))
                .finally(() => this._pendingRegistrationIds.delete(newReg.id));
        }

        const currentStudent = this.getCurrentStudent();
        if (currentStudent && (newReg.collegeName || newReg.presentStudy)) {
            currentStudent.collegeName = newReg.collegeName || currentStudent.collegeName || '';
            currentStudent.presentStudy = newReg.presentStudy || currentStudent.presentStudy || '';

            const allStudents = this.getStudents();
            const sIdx = allStudents.findIndex(s => s.id === currentStudent.id || s.sucCode === currentStudent.sucCode);
            if (sIdx >= 0) {
                allStudents[sIdx] = currentStudent;
                this.students = allStudents;
                try {
                    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
                    localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(currentStudent));
                } catch (e) {}

                this._sendServerRequest('/api/students', 'POST', { student: currentStudent });

                if (typeof window !== 'undefined' && window.UseasFirebase) {
                    this._safeCloudCall(window.UseasFirebase.saveStudentToCloud(currentStudent));
                }
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }

        return { success: true, registration: newReg };
    }

    resetToDefault() {
        const deletedIds = [];
        this.getCourses().forEach(c => {
            this.deletedCourseIds.add(c.id);
            this._clearCourseDirty(c.id);
            deletedIds.push(c.id);
        });
        this.courses = [];
        this.progress = {};
        this.registrations = [];

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify([]));
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify({}));
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify([]));
        } catch (e) {}

        this._sendServerRequest('/api/courses/reset', 'POST', { deletedCourseIds: deletedIds });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            this._lastCloudSyncPromise = (async () => {
                if (!this.isAdminCloudConnected()) {
                    return { ok: false, reason: 'not-admin-auth' };
                }
                try {
                    await window.UseasFirebase.resetCoursesInCloud();
                    await this._safeCloudCall(window.UseasFirebase.saveSiteSettingsToCloud(this.getSiteSettings()));
                    await this._safeCloudCall(window.UseasFirebase.syncProgressToCloud({}));
                    await this._safeCloudCall(window.UseasFirebase.syncRegistrationsToCloud([]));
                    return { ok: true, reason: 'synced' };
                } catch (err) {
                    return { ok: false, reason: 'error', error: err && err.message ? err.message : 'Cloud reset failed' };
                }
            })();
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
            window.dispatchEvent(new CustomEvent('progress-updated'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
    }
}

if (typeof window !== 'undefined') {
    window.UseasStore = new StoreManager();
}
