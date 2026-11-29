const test = require('node:test');
const assert = require('node:assert/strict');
const {
    AUTHORIZED_ADMIN_EMAILS,
    isAuthorizedAdminEmail,
    shouldSeedInitialCloud,
    reconcileCloudCourses,
    filterCoursesForSync,
    extractFirebaseClientConfig,
    formatFirebaseAuthError,
    normalizeCourseSnapshotRecord,
    diffCourseCatalog
} = require('./sync-utils.js');

test('isAuthorizedAdminEmail authorizes primary and legacy admin emails case-insensitively', () => {
    assert.ok(AUTHORIZED_ADMIN_EMAILS.includes('saisandeeep74@gmail.com'));
    assert.equal(isAuthorizedAdminEmail('saisandeeep74@gmail.com'), true);
    assert.equal(isAuthorizedAdminEmail('  SAISANDEEEP74@GMAIL.COM '), true);
    assert.equal(isAuthorizedAdminEmail('saisandeep6781@gmail.com'), true);
    assert.equal(isAuthorizedAdminEmail('saisandeep74@gmail.com'), false);
    assert.equal(isAuthorizedAdminEmail('student@gmail.com'), false);
    assert.equal(isAuthorizedAdminEmail(''), false);
    assert.equal(isAuthorizedAdminEmail(null), false);
});

test('reconcileCloudCourses defers when initial snapshot is empty from cache', () => {
    const localDefaults = [{ id: 'course-101', title: 'Default 1' }];
    const res = reconcileCloudCourses({
        cloudCourses: [],
        localCourses: localDefaults,
        deletedCourseIds: [],
        dirtyCourseIds: [],
        isAdminCloud: true,
        isFromCache: true,
        cloudSettingsExists: false,
        cloudHadCourses: false,
        cloudCoursesSynced: false
    });
    assert.equal(res.defer, true);
    assert.deepEqual(res.courses, localDefaults);
});

test('reconcileCloudCourses seeds cloud ONLY on uninitialized cloud from server snapshot', () => {
    const localDefaults = [{ id: 'course-101', title: 'Default 1' }];
    const res = reconcileCloudCourses({
        cloudCourses: [],
        localCourses: localDefaults,
        deletedCourseIds: [],
        dirtyCourseIds: [],
        isAdminCloud: true,
        isFromCache: false,
        cloudSettingsExists: false,
        cloudHadCourses: false,
        cloudCoursesSynced: false
    });
    assert.equal(res.defer, false);
    assert.equal(res.needsSeed, true);
    assert.deepEqual(res.courses, localDefaults);

    // Non-admin viewer does NOT seed cloud
    const viewerRes = reconcileCloudCourses({
        cloudCourses: [],
        localCourses: localDefaults,
        deletedCourseIds: [],
        dirtyCourseIds: [],
        isAdminCloud: false,
        isFromCache: false,
        cloudSettingsExists: false,
        cloudHadCourses: false,
        cloudCoursesSynced: false
    });
    assert.equal(viewerRes.needsSeed, false);
});

test('Device B admin login does NOT resurrect deleted default courses when cloud already has courses or site settings', () => {
    const deviceBDefaults = [
        { id: 'course-101', title: 'Default Web', updatedAt: undefined },
        { id: 'course-102', title: 'Default Python', updatedAt: undefined }
    ];
    const cloudCatalog = [
        { id: 'course-999', title: 'Custom Flipkart Course', updatedAt: 1700000000 }
    ];

    const res = reconcileCloudCourses({
        cloudCourses: cloudCatalog,
        localCourses: deviceBDefaults,
        deletedCourseIds: [],
        dirtyCourseIds: [],
        isAdminCloud: true,
        isFromCache: false,
        cloudSettingsExists: true,
        cloudHadCourses: true,
        cloudCoursesSynced: false
    });

    assert.equal(res.defer, false);
    assert.equal(res.needsSeed, false);
    assert.equal(res.authoritativeFromCloud, true);
    assert.deepEqual(res.courses.map(c => c.id), ['course-999']);
});

test('Admin cleared catalog (0 cloud courses + site_settings exists) stays empty across all devices', () => {
    const deviceBDefaults = [{ id: 'course-101', title: 'Default Web' }];
    const res = reconcileCloudCourses({
        cloudCourses: [],
        localCourses: deviceBDefaults,
        deletedCourseIds: [],
        dirtyCourseIds: [],
        isAdminCloud: true,
        isFromCache: false,
        cloudSettingsExists: true,
        cloudHadCourses: false,
        cloudCoursesSynced: false
    });

    assert.equal(res.defer, false);
    assert.equal(res.needsSeed, false);
    assert.equal(shouldSeedInitialCloud({
        cloudCoursesCount: 0,
        cloudSettingsExists: true,
        localCoursesCount: 1,
        isAdminCloud: true,
        isFromCache: false
    }), false);
    assert.deepEqual(res.courses, []);
});

test('Offline dirty course edit on Device A merges into cloud on Admin sign-in without resurrecting defaults', () => {
    const localCourses = [
        { id: 'course-101', title: 'Unedited Default' },
        { id: 'course-555', title: 'Offline Draft Course', updatedAt: 2000 }
    ];
    const cloudCourses = [
        { id: 'course-202', title: 'Cloud Course', updatedAt: 1000 }
    ];
    const res = reconcileCloudCourses({
        cloudCourses,
        localCourses,
        deletedCourseIds: [],
        dirtyCourseIds: ['course-555'],
        isAdminCloud: true,
        isFromCache: false,
        cloudSettingsExists: true,
        cloudHadCourses: true,
        cloudCoursesSynced: false
    });

    assert.deepEqual(res.courses.map(c => c.id).sort(), ['course-202', 'course-555']);
    assert.deepEqual(res.dirtyToPush.map(c => c.id), ['course-555']);
});

test('filterCoursesForSync skips non-dirty defaults during auto-login sync when cloud is initialized', () => {
    const courses = [
        { id: 'course-101', title: 'Default' },
        { id: 'course-custom', title: 'Edited Offline' }
    ];
    const autoSync = filterCoursesForSync({
        courses,
        deletedCourseIds: [],
        dirtyCourseIds: ['course-custom'],
        onlyDirtyWhenCloudInitialized: true,
        cloudInitialized: true
    });
    assert.deepEqual(autoSync.map(c => c.id), ['course-custom']);

    const manualSync = filterCoursesForSync({
        courses,
        deletedCourseIds: [],
        dirtyCourseIds: ['course-custom'],
        onlyDirtyWhenCloudInitialized: false,
        cloudInitialized: true
    });
    assert.deepEqual(manualSync.map(c => c.id), ['course-101', 'course-custom']);
});

test('extractFirebaseClientConfig normalizes API response and static firebase-applet-config.json while rejecting placeholders', () => {
    const apiCfg = extractFirebaseClientConfig({
        configured: true,
        config: {
            projectId: 'gen-lang-client-0134331746',
            apiKey: 'AIzaTestKey123',
            firestoreDatabaseId: 'ai-studio-db-1'
        }
    });
    assert.equal(apiCfg.projectId, 'gen-lang-client-0134331746');
    assert.equal(apiCfg.apiKey, 'AIzaTestKey123');
    assert.equal(apiCfg.firestoreDatabaseId, 'ai-studio-db-1');
    assert.equal(apiCfg.authDomain, 'gen-lang-client-0134331746.firebaseapp.com');

    const staticJsonCfg = extractFirebaseClientConfig({
        projectId: 'gen-lang-client-0134331746',
        appId: '1:917:web:abc',
        apiKey: 'AIzaStaticKey456',
        authDomain: 'gen-lang-client-0134331746.firebaseapp.com',
        firestoreDatabaseId: 'ai-studio-db-1'
    });
    assert.equal(staticJsonCfg.projectId, 'gen-lang-client-0134331746');
    assert.equal(staticJsonCfg.apiKey, 'AIzaStaticKey456');

    assert.equal(extractFirebaseClientConfig({ configured: false, config: null }), null);
    assert.equal(extractFirebaseClientConfig({ projectId: 'remixed-project-id', apiKey: 'AIzaPlaceholder' }), null);
    assert.equal(extractFirebaseClientConfig({ projectId: 'gen-lang-client-0134331746', apiKey: '' }), null);
});

test('formatFirebaseAuthError gives actionable guidance for unauthorized domains and rules denials', () => {
    const domainErr = formatFirebaseAuthError({ code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' }, 'saisandeep647.github.io');
    assert.match(domainErr, /saisandeep647\.github\.io/);
    assert.match(domainErr, /Authorized Domains/i);

    const permErr = formatFirebaseAuthError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' });
    assert.match(permErr, /firestore\.rules/);
    assert.match(permErr, /saisandeeep74@gmail\.com/);
});

test('normalizeCourseSnapshotRecord normalizes Firestore course docs and defaults missing optional fields', () => {
    const normalized = normalizeCourseSnapshotRecord(
        {
            title: 'Java Masterclass',
            category: 'Programming',
            isPublished: true,
            createdAt: { seconds: 100 },
            updatedAt: { seconds: 200 }
        },
        'course-java-1',
        (ts) => (ts && ts.seconds ? ts.seconds * 1000 : 0)
    );
    assert.equal(normalized.id, 'course-java-1');
    assert.equal(normalized.title, 'Java Masterclass');
    assert.equal(normalized.level, 'All Levels');
    assert.equal(normalized.isScrolling, true);
    assert.equal(normalized.isPublished, true);
    assert.deepEqual(normalized.lessons, []);
    assert.equal(normalized.createdAt, 100000);
    assert.equal(normalized.updatedAt, 200000);
    assert.equal(normalizeCourseSnapshotRecord({}, ''), null);
});

test('diffCourseCatalog detects added, updated, and removed courses accurately', () => {
    const base = [
        { id: 'c1', title: 'Course 1', category: 'Web', lessons: [{ id: 'l1', title: 'L1' }], isPublished: true },
        { id: 'c2', title: 'Course 2', category: 'Python', lessons: [], isPublished: true }
    ];
    const unchanged = diffCourseCatalog(base, [
        { ...base[0], updatedAt: 9999 },
        { ...base[1], updatedAt: 9999 }
    ]);
    assert.equal(unchanged.hasChanges, false);

    const changed = diffCourseCatalog(base, [
        { ...base[0], title: 'Course 1 Updated', lessons: [{ id: 'l1', title: 'L1' }, { id: 'l2', title: 'L2' }] },
        { id: 'c3', title: 'Java Class', category: 'Programming', lessons: [] }
    ]);
    assert.equal(changed.hasChanges, true);
    assert.deepEqual(changed.addedIds, ['c3']);
    assert.deepEqual(changed.updatedIds, ['c1']);
    assert.deepEqual(changed.removedIds, ['c2']);
});


