(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.UseasSyncUtils = factory();
    }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const AUTHORIZED_ADMIN_EMAILS = Object.freeze([
        'saisandeeep74@gmail.com',
        'saisandeep6781@gmail.com'
    ]);

    function isAuthorizedAdminEmail(email) {
        if (!email || typeof email !== 'string') return false;
        const normalized = email.trim().toLowerCase();
        return AUTHORIZED_ADMIN_EMAILS.includes(normalized);
    }

    function toSet(input) {
        if (input instanceof Set) return input;
        if (Array.isArray(input)) return new Set(input.filter(Boolean));
        return new Set();
    }

    function shouldSeedInitialCloud(opts = {}) {
        const cloudCoursesCount = Number(opts.cloudCoursesCount) || 0;
        const cloudSettingsExists = Boolean(opts.cloudSettingsExists);
        const cloudHadCourses = Boolean(opts.cloudHadCourses);
        const localCoursesCount = Number(opts.localCoursesCount) || 0;
        const isAdminCloud = Boolean(opts.isAdminCloud);
        const isFromCache = Boolean(opts.isFromCache);

        return Boolean(
            isAdminCloud &&
            !isFromCache &&
            cloudCoursesCount === 0 &&
            !cloudHadCourses &&
            !cloudSettingsExists &&
            localCoursesCount > 0
        );
    }

    function reconcileCloudCourses(opts = {}) {
        const cloudCourses = Array.isArray(opts.cloudCourses) ? opts.cloudCourses : [];
        const localCourses = Array.isArray(opts.localCourses) ? opts.localCourses : [];
        const deletedSet = toSet(opts.deletedCourseIds);
        const dirtySet = toSet(opts.dirtyCourseIds);
        const isAdminCloud = Boolean(opts.isAdminCloud);
        const isFromCache = Boolean(opts.isFromCache);
        const cloudSettingsExists = Boolean(opts.cloudSettingsExists);
        const cloudHadCourses = Boolean(opts.cloudHadCourses);
        const cloudCoursesSynced = Boolean(opts.cloudCoursesSynced);

        const validCloud = cloudCourses.filter(c => c && typeof c === 'object' && c.id && !deletedSet.has(c.id));
        const validLocal = localCourses.filter(c => c && typeof c === 'object' && c.id && !deletedSet.has(c.id));

        if (cloudCourses.length === 0 && isFromCache && !cloudCoursesSynced) {
            return {
                defer: true,
                courses: validLocal,
                needsSeed: false,
                cloudHadCourses,
                dirtyToPush: [],
                authoritativeFromCloud: false
            };
        }

        const nextCloudHadCourses = cloudHadCourses || cloudCourses.length > 0;
        const cloudInitialized = nextCloudHadCourses || cloudSettingsExists;

        if (!cloudInitialized) {
            const needsSeed = shouldSeedInitialCloud({
                cloudCoursesCount: cloudCourses.length,
                cloudSettingsExists,
                cloudHadCourses: nextCloudHadCourses,
                localCoursesCount: validLocal.length,
                isAdminCloud,
                isFromCache
            });
            return {
                defer: false,
                courses: validLocal,
                needsSeed,
                cloudHadCourses: nextCloudHadCourses,
                dirtyToPush: [],
                authoritativeFromCloud: false
            };
        }

        // Cloud Firestore is initialized: authoritative source of truth across all devices.
        // Only merge explicitly dirty offline edits made on this device before Admin Cloud connected.
        if (isAdminCloud && !cloudCoursesSynced && dirtySet.size > 0) {
            const mergedMap = new Map();
            validCloud.forEach(c => mergedMap.set(c.id, c));
            const dirtyToPush = [];
            validLocal.forEach(localC => {
                if (!dirtySet.has(localC.id)) return;
                const cloudC = mergedMap.get(localC.id);
                if (!cloudC || (localC.updatedAt || 0) >= (cloudC.updatedAt || 0)) {
                    mergedMap.set(localC.id, localC);
                    dirtyToPush.push(localC);
                }
            });
            return {
                defer: false,
                courses: Array.from(mergedMap.values()),
                needsSeed: false,
                cloudHadCourses: nextCloudHadCourses,
                dirtyToPush,
                authoritativeFromCloud: !isFromCache
            };
        }

        return {
            defer: false,
            courses: validCloud,
            needsSeed: false,
            cloudHadCourses: nextCloudHadCourses,
            dirtyToPush: [],
            authoritativeFromCloud: !isFromCache
        };
    }

    function filterCoursesForSync(opts = {}) {
        const courses = Array.isArray(opts.courses) ? opts.courses : [];
        const deletedSet = toSet(opts.deletedCourseIds);
        const dirtySet = toSet(opts.dirtyCourseIds);
        const onlyDirtyWhenCloudInitialized = Boolean(opts.onlyDirtyWhenCloudInitialized);
        const cloudInitialized = Boolean(opts.cloudInitialized);

        const valid = courses.filter(c => c && typeof c === 'object' && c.id && !deletedSet.has(c.id));
        if (onlyDirtyWhenCloudInitialized && cloudInitialized) {
            return valid.filter(c => dirtySet.has(c.id));
        }
        return valid;
    }

    function extractFirebaseClientConfig(raw) {
        if (!raw || typeof raw !== 'object') return null;
        if (Object.prototype.hasOwnProperty.call(raw, 'configured')) {
            if (!raw.configured || !raw.config || typeof raw.config !== 'object') return null;
            raw = raw.config;
        }
        const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '';
        const projectId = typeof raw.projectId === 'string' ? raw.projectId.trim() : '';
        if (!apiKey || !projectId || projectId === 'remixed-project-id') {
            return null;
        }
        return {
            apiKey,
            appId: typeof raw.appId === 'string' ? raw.appId.trim() : '',
            authDomain: typeof raw.authDomain === 'string' ? raw.authDomain.trim() : `${projectId}.firebaseapp.com`,
            firestoreDatabaseId: typeof raw.firestoreDatabaseId === 'string' ? raw.firestoreDatabaseId.trim() : '',
            projectId,
            storageBucket: typeof raw.storageBucket === 'string' ? raw.storageBucket.trim() : '',
            messagingSenderId: typeof raw.messagingSenderId === 'string' ? raw.messagingSenderId.trim() : '',
            measurementId: typeof raw.measurementId === 'string' ? raw.measurementId.trim() : ''
        };
    }

    function formatFirebaseAuthError(err, currentHost) {
        const rawCode = err && err.code ? String(err.code) : '';
        const rawMsg = err && err.message ? String(err.message) : '';
        const host = currentHost ? String(currentHost).trim() : '';

        if (rawCode === 'auth/unauthorized-domain' || rawMsg.includes('auth/unauthorized-domain')) {
            const domainHint = host ? ` (${host})` : '';
            return `Google Sign-In blocked: this domain${domainHint} is not in Firebase Authorized Domains. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains, or sign in on the AI Studio Admin URL.`;
        }
        if (rawCode === 'permission-denied' || rawMsg.includes('permission-denied') || rawMsg.includes('Missing or insufficient permissions')) {
            return 'Cloud Firestore permission denied: publish the updated firestore.rules in Firebase Console so saisandeeep74@gmail.com has Admin write access.';
        }
        if (rawCode === 'auth/popup-closed-by-user' || rawMsg.includes('auth/popup-closed-by-user')) {
            return 'Google Sign-In popup was closed before completing sign-in.';
        }
        if (rawCode === 'auth/popup-blocked' || rawMsg.includes('auth/popup-blocked')) {
            return 'Popup was blocked by your browser. Please allow popups for this site and click Sign in with Google again.';
        }
        return rawMsg || 'Google sign-in failed.';
    }

    function normalizeCourseSnapshotRecord(rawData, docId, toEpochMsFn) {
        const data = (rawData && typeof rawData === 'object') ? rawData : {};
        const toMs = typeof toEpochMsFn === 'function'
            ? toEpochMsFn
            : (v) => (typeof v === 'number' ? v : 0);
        const id = String(data.id || docId || '').trim();
        if (!id) return null;
        return {
            ...data,
            id,
            title: String(data.title || 'Untitled Course'),
            category: String(data.category || 'General'),
            level: String(data.level || 'All Levels'),
            description: String(data.description || ''),
            thumbnail: String(data.thumbnail || ''),
            isTop: Boolean(data.isTop),
            isScrolling: data.isScrolling !== false,
            isPublished: data.isPublished !== false,
            lessons: Array.isArray(data.lessons) ? data.lessons : [],
            createdAt: toMs(data.createdAt),
            updatedAt: toMs(data.updatedAt)
        };
    }

    function diffCourseCatalog(prevCourses, nextCourses) {
        const prevList = Array.isArray(prevCourses) ? prevCourses.filter(c => c && c.id) : [];
        const nextList = Array.isArray(nextCourses) ? nextCourses.filter(c => c && c.id) : [];
        const prevMap = new Map(prevList.map(c => [c.id, c]));
        const nextMap = new Map(nextList.map(c => [c.id, c]));

        const addedIds = [];
        const removedIds = [];
        const updatedIds = [];

        nextList.forEach(nextC => {
            const prevC = prevMap.get(nextC.id);
            if (!prevC) {
                addedIds.push(nextC.id);
                return;
            }
            const changed =
                (prevC.title || '') !== (nextC.title || '') ||
                (prevC.category || '') !== (nextC.category || '') ||
                (prevC.level || '') !== (nextC.level || '') ||
                (prevC.description || '') !== (nextC.description || '') ||
                (prevC.thumbnail || '') !== (nextC.thumbnail || '') ||
                Boolean(prevC.isTop) !== Boolean(nextC.isTop) ||
                (prevC.isScrolling !== false) !== (nextC.isScrolling !== false) ||
                (prevC.isPublished !== false) !== (nextC.isPublished !== false) ||
                JSON.stringify(prevC.lessons || []) !== JSON.stringify(nextC.lessons || []);
            if (changed) {
                updatedIds.push(nextC.id);
            }
        });

        prevList.forEach(prevC => {
            if (!nextMap.has(prevC.id)) {
                removedIds.push(prevC.id);
            }
        });

        return {
            addedIds,
            removedIds,
            updatedIds,
            hasChanges: addedIds.length > 0 || removedIds.length > 0 || updatedIds.length > 0
        };
    }

    return {
        AUTHORIZED_ADMIN_EMAILS,
        isAuthorizedAdminEmail,
        shouldSeedInitialCloud,
        reconcileCloudCourses,
        filterCoursesForSync,
        extractFirebaseClientConfig,
        formatFirebaseAuthError,
        normalizeCourseSnapshotRecord,
        diffCourseCatalog
    };
}));
